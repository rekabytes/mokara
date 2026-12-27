import {
  GRACE_DAYS,
  isPaidPlan,
  PLAN_IDS,
  priceKey,
  type BillingInterval,
  type PaidPlan,
  type PlanId,
  type PriceKey,
} from "@mokara/shared/plans";
import { startsFree, TRIAL_DAYS } from "@mokara/shared/plan-offer";
import Stripe from "stripe";
import type { Prisma } from "@mokara/db/prisma/generated/client";
import { prisma } from "../db.ts";
import { billingConfigured, env } from "../env.ts";
import { dbErrorInfo } from "./db-error.ts";
import { log } from "./logger.ts";
import { applyPlanChange } from "./plan-enforcement.ts";
import { effectivePlan, planForPriceKey } from "./plans.ts";

// PRD-11 Phase 2 — the ONLY module that talks to Stripe. Everything the
// processor knows about "who pays for what" funnels through here into the
// three columns `users` carries (stripe_customer_id, grace_until,
// period_end) plus `users.plan` — and this module is the ONLY writer of
// `users.plan`: the webhook and the sync endpoint, both running the SAME
// mapping below.
//
// Operator grants live in their own column (`users.plan_override`, written only
// by routes/admin.ts), so the two writers never reconcile against each other;
// effectivePlan() in lib/plans.ts is the one place that decides which applies.
// A subscription resolving to a known tier clears the grant, so money still
// outranks an operator for anyone actually paying.
//
// The checkout redirect never grants anything (PRD §2.2), and
// a price that planForPriceKey() does not know grants nothing
// either — this account also bills for another product, and its prices must
// never be able to touch a Mokara plan.
//
// Status mapping (the §6.5/§3 freeze model, decided 2026-09-07):
//   active | trialing  → plan granted, period_end tracked
//   past_due | unpaid  → plan KEPT, grace_until = 7 days after the payment
//                        first failed. Retries never move it. After that date
//                        effectivePlan() answers free until payment succeeds.
//   anything else      → free, billing fields cleared. Data is never
//                        deleted — over-cap state just freezes (§3).

let client: Stripe | null = null;

/** Lazy like storage.ts's s3(): built once, only ever called behind billingConfigured. */
export function stripeClient(): Stripe {
  client ??= new Stripe(env.STRIPE_SECRET_KEY);
  return client;
}

// One for every plan that can be bought, monthly and yearly. Opening a plan in the
// shared list makes this fail to compile until its settings are here.
const PRICE_IDS: Record<PriceKey, string> = {
  starter_monthly: env.STRIPE_PRICE_STARTER,
  starter_yearly: env.STRIPE_PRICE_STARTER_YEARLY,
  pro_monthly: env.STRIPE_PRICE_PRO_MONTHLY,
  pro_yearly: env.STRIPE_PRICE_PRO_YEARLY,
};

/** The Stripe price to charge, or null when this one is not set up. */
export function priceIdFor(plan: PaidPlan, interval: BillingInterval): string | null {
  return PRICE_IDS[priceKey(plan, interval)] || null;
}

/** Which plans can be bought, by billing interval. A closed plan answers no twice. */
export function purchaseOptions() {
  const sold = (plan: PlanId, interval: BillingInterval) =>
    billingConfigured && isPaidPlan(plan) && priceIdFor(plan, interval) !== null;
  return Object.fromEntries(
    PLAN_IDS.filter((plan) => plan !== "free").map((plan) => [
      plan,
      { monthly: sold(plan, "monthly"), yearly: sold(plan, "yearly") },
    ])
  );
}

/** Resolve the plan a subscription pays for. Unknown price → no plan. */
function planForSubscription(sub: Stripe.Subscription): PlanId | null {
  const lookupKey = sub.items.data[0]?.price.lookup_key;
  return lookupKey ? planForPriceKey(lookupKey) : null;
}

/** How often a Mokara subscription is billed. Another product's says nothing here. */
function intervalForSubscription(sub: Stripe.Subscription): BillingInterval | null {
  if (planForSubscription(sub) === null) return null;
  switch (sub.items.data[0]?.price.recurring?.interval) {
    case "month":
      return "monthly";
    case "year":
      return "yearly";
    default:
      return null;
  }
}

/** Flexible billing keeps the period clock on the items; take the furthest. */
function periodEndForSubscription(sub: Stripe.Subscription): Date | null {
  let end: number | null = null;
  for (const item of sub.items.data) {
    if (item.current_period_end > (end ?? 0)) end = item.current_period_end;
  }
  return end === null ? null : new Date(end * 1000);
}

/**
 * When the grace period ends: 7 days after the oldest unpaid invoice was due.
 * Reading it from Stripe gives the same date for every retry and for late or
 * repeated updates. A later failure has its own invoice, so its own 7 days.
 */
async function graceEndFor(userId: string, sub: Stripe.Subscription): Promise<Date> {
  let starts: number[] = [];
  try {
    const open = await stripeClient().invoices.list({
      subscription: sub.id,
      status: "open",
      limit: 100,
    });
    starts = open.data
      .filter((invoice) => invoice.attempted)
      .map((invoice) => invoice.status_transitions.finalized_at ?? invoice.created);
  } catch (error) {
    // Only a key without invoice access. Anything else fails and is retried.
    if (!(error instanceof Stripe.errors.StripePermissionError)) throw error;
    log.warn("billing: the Stripe key cannot read invoices — grace starts from this update");
  }
  if (starts.length > 0) return new Date((Math.min(...starts) + GRACE_DAYS * 86_400) * 1000);
  // Keep a date that is already set.
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { graceUntil: true },
  });
  return user?.graceUntil ?? new Date(Date.now() + GRACE_DAYS * 86_400_000);
}

type BillingSource = "webhook" | "user_sync";
function billingFailureCode(error: unknown): string {
  if (error instanceof Stripe.errors.StripeError) {
    if (error.type === "StripeConnectionError") return "stripe_unavailable";
    if (error.type === "StripeRateLimitError") return "stripe_rate_limited";
    if (error.type === "StripeAuthenticationError") return "stripe_configuration_error";
  }
  return "billing_reconciliation_failed";
}
function subscriptionWarning(sub: Stripe.Subscription): string | null {
  return (sub.status === "active" || sub.status === "trialing") && planForSubscription(sub) === null
    ? "billing_unmapped_price"
    : null;
}
async function recordBillingAttempt(
  userId: string | null,
  source: BillingSource,
  errorCode: string | null
): Promise<void> {
  await prisma.$transaction(async (tx) => {
    if (userId)
      await tx.user.update({
        where: { id: userId },
        data: { billingAttemptedAt: new Date(), billingErrorCode: errorCode },
      });
    await tx.billingReconciliationEvent.create({
      data: { userId, source, outcome: errorCode ? "failed" : "verified", errorCode },
    });
  });
}

async function writePlan(
  userId: string,
  data: {
    plan?: PlanId;
    graceUntil: Date | null;
    periodEnd: Date | null;
    interval: BillingInterval | null;
    /** Retire an operator grant — see the active/trialing branch below. */
    clearGrant?: boolean;
  },
  sub: Stripe.Subscription
): Promise<void> {
  // New checkout subscriptions carry an explicit policy marker. Existing
  // subscriptions renewing the same tier retain their legacy policy; buying
  // a different mapped paid tier also transitions permanently to account-wide.
  const current = await prisma.user.findUnique({
    where: { id: userId },
    select: { plan: true, planOverride: true, graceUntil: true },
  });
  const before = current && effectivePlan(current);
  const adoptAccountPolicy =
    data.clearGrant &&
    (sub.metadata.people_policy === "account" ||
      (current !== null && current.plan !== "free" && current.plan !== data.plan));
  const updated = await prisma.user.update({
    where: { id: userId },
    data: {
      ...(data.plan ? { plan: data.plan } : {}),
      ...(data.clearGrant ? { planOverride: null } : {}),
      ...(adoptAccountPolicy ? { peoplePolicy: "account" } : {}),
      graceUntil: data.graceUntil,
      periodEnd: data.periodEnd,
      billingInterval: data.interval,
      billingStatus: sub.status,
      billingCancelAtPeriodEnd: sub.cancel_at_period_end,
      billingCancelAt: sub.cancel_at ? new Date(sub.cancel_at * 1000) : null,
      billingVerifiedAt: new Date(),
    },
    select: { plan: true, planOverride: true, graceUntil: true },
  });
  if (effectivePlan(updated) !== before) await applyPlanChange(userId);
}

/** The one mapping, applied to a freshly-retrieved subscription. */
export async function applySubscription(userId: string, sub: Stripe.Subscription): Promise<void> {
  switch (sub.status) {
    case "active":
    case "trialing": {
      const plan = planForSubscription(sub);
      if (!plan) {
        // A live subscription we cannot resolve is a config bug, not a
        // grant: stay honest (free) and shout in the log.
        log.warn(
          `billing: subscription ${sub.id} has no plan for its price lookup_key — user kept at free`
        );
      }
      await writePlan(
        userId,
        {
          plan: plan ?? "free",
          // Money outranks an operator: a subscription that resolves to a known
          // tier retires the grant, so the two writers cannot disagree afterwards.
          // An UNMAPPED price is a config bug (warned about above), not a purchase
          // — it must not silently revoke someone's comp.
          clearGrant: plan !== null,
          graceUntil: null,
          periodEnd: periodEndForSubscription(sub),
          interval: intervalForSubscription(sub),
        },
        sub
      );
      return;
    }
    case "past_due":
    case "unpaid":
      // Keep whatever plan they had; the grace date decides how long it applies.
      await writePlan(
        userId,
        {
          graceUntil: await graceEndFor(userId, sub),
          periodEnd: null,
          interval: intervalForSubscription(sub),
        },
        sub
      );
      return;
    default:
      // canceled / incomplete_expired / paused / unknown → the
      // subscription pays for nothing.
      await writePlan(
        userId,
        { plan: "free", graceUntil: null, periodEnd: null, interval: null },
        sub
      );
  }
}

/** Which Mokara user does this subscription belong to? metadata first, customer id as the fallback. */
async function userIdForSubscription(sub: Stripe.Subscription): Promise<string | null> {
  const fromMeta = sub.metadata["user_id"];
  if (fromMeta) {
    const byId = await prisma.user.findUnique({ where: { id: fromMeta }, select: { id: true } });
    if (byId) return byId.id;
  }
  const customerId = typeof sub.customer === "string" ? sub.customer : sub.customer.id;
  const byCustomer = await prisma.user.findFirst({
    where: { stripeCustomerId: customerId },
    select: { id: true },
  });
  return byCustomer?.id ?? null;
}

/**
 * Re-fetch the subscription and apply it. Webhook payloads can arrive out of
 * order, so the payload is a trigger only — the retrieved object is the truth.
 */
export async function applySubscriptionById(subscriptionId: string): Promise<string | null> {
  if (!billingConfigured) return null;
  let userId: string | null = null;
  try {
    const sub = await stripeClient().subscriptions.retrieve(subscriptionId);
    userId = await userIdForSubscription(sub);
    if (!userId) {
      log.warn("billing: subscription matches no user — ignored");
      return null;
    }
    const customerId = typeof sub.customer === "string" ? sub.customer : sub.customer.id;
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { stripeCustomerId: true },
    });
    let warning: string | null;
    if (user?.stripeCustomerId === customerId) {
      // Look at all of them: news about an old subscription must not end a newer one.
      warning = await reconcileBillingForUser(userId, customerId, sub);
    } else {
      await applySubscription(userId, sub);
      warning = subscriptionWarning(sub);
    }
    await recordBillingAttempt(userId, "webhook", warning);
    return userId;
  } catch (error) {
    await recordBillingAttempt(userId, "webhook", billingFailureCode(error)).catch(() =>
      log.warn("Billing failure history unavailable")
    );
    throw error;
  }
}

/**
 * The belt-and-braces path for when the webhook cannot reach us (local dev
 * without the Stripe CLI, a dropped event): re-read this user's subscriptions
 * and apply the live one. A user with no customer has nothing to sync.
 */
export async function syncBillingForUser(
  userId: string,
  source: BillingSource = "user_sync"
): Promise<void> {
  if (!billingConfigured) return;
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { stripeCustomerId: true },
  });
  if (!user?.stripeCustomerId) return;
  try {
    const warning = await reconcileBillingForUser(userId, user.stripeCustomerId);
    await recordBillingAttempt(userId, source, warning);
  } catch (error) {
    await recordBillingAttempt(userId, source, billingFailureCode(error)).catch(() =>
      log.warn("Billing failure history unavailable")
    );
    throw error;
  }
}

/** Paid for, or still waiting for a payment. */
const PAYING = new Set<Stripe.Subscription.Status>(["active", "trialing", "past_due", "unpaid"]);
const ENDED = new Set<Stripe.Subscription.Status>(["canceled", "incomplete_expired"]);

/** A customer's Mokara subscriptions, newest first. This account sells other products too. */
async function mokaraSubscriptions(customerId: string): Promise<Stripe.Subscription[]> {
  const subscriptions: Stripe.Subscription[] = [];
  const cursors = new Set<string>();
  let cursor: string | undefined;
  while (true) {
    const page = await stripeClient().subscriptions.list({
      customer: customerId,
      status: "all",
      limit: 100,
      ...(cursor ? { starting_after: cursor } : {}),
    });
    subscriptions.push(...page.data);
    if (!page.has_more) break;
    cursor = page.data.at(-1)?.id;
    if (!cursor || cursors.has(cursor)) throw new Error("Invalid billing pagination");
    cursors.add(cursor);
  }
  return subscriptions.filter(isMokaraSubscription);
}

/** Checkout puts the user on every subscription it sells. */
function isMokaraSubscription(sub: Stripe.Subscription): boolean {
  return Boolean(sub.metadata["user_id"]) || planForSubscription(sub) !== null;
}

/** `changed` is the subscription an update was about, in case the list is a moment behind. */
async function reconcileBillingForUser(
  userId: string,
  customerId: string,
  changed?: Stripe.Subscription
): Promise<string | null> {
  const subscriptions = await mokaraSubscriptions(customerId);
  if (
    changed &&
    isMokaraSubscription(changed) &&
    !subscriptions.some((sub) => sub.id === changed.id)
  )
    subscriptions.unshift(changed);
  // A customer with NO subscription at all has nothing to reconcile, and that
  // state is routine rather than rare: starting a checkout persists the customer
  // (routes/billing.ts) whether or not anyone ever pays, so an abandoned Stripe
  // page leaves exactly this shape. Writing `free` here was a harmless no-op
  // while Stripe was the plan's only writer — and destructive the moment an
  // operator grant existed, because it wiped the grant on every /settings load.
  // "Never subscribed" is not "the subscription ended", so it gets no opinion.
  //
  // A CANCELED subscription is still in this list (status: "all"), so the
  // cancel → free fallthrough below is untouched and a churned payer still drops.
  if (subscriptions.length === 0) {
    await prisma.user.update({
      where: { id: userId },
      data: {
        billingStatus: "none",
        billingInterval: null,
        billingCancelAtPeriodEnd: false,
        billingCancelAt: null,
        billingVerifiedAt: new Date(),
      },
    });
    return null;
  }

  const live =
    subscriptions.find((s) => s.status === "active" || s.status === "trialing") ??
    subscriptions.find((s) => s.status === "past_due") ??
    subscriptions.find((s) => s.status === "unpaid");
  if (live) {
    await applySubscription(userId, live);
    // Checkout prevents this. If it exists anyway, an admin has to refund one.
    if (subscriptions.filter((sub) => PAYING.has(sub.status)).length > 1)
      return "billing_duplicate_subscriptions";
    return subscriptionWarning(live);
  }
  // Preserve the existing free-plan fallthrough while recording the newest
  // terminal subscription's actual status rather than inventing cancellation.
  const terminal = [...subscriptions].sort((a, b) => b.created - a.created)[0];
  if (terminal) await applySubscription(userId, terminal);
  return null;
}

/** Create-or-reuse the customer; the id is persisted the first time. */
async function ensureStripeCustomer(tx: Prisma.TransactionClient, userId: string): Promise<string> {
  const user = await tx.user.findUnique({
    where: { id: userId },
    select: { stripeCustomerId: true, displayName: true, username: true },
  });
  if (!user) throw new Error(`ensureStripeCustomer: no user ${userId}`);
  if (user.stripeCustomerId) return user.stripeCustomerId;
  const customer = await stripeClient().customers.create({
    name: user.displayName ?? user.username,
    metadata: { user_id: userId },
  });
  await tx.user.update({ where: { id: userId }, data: { stripeCustomerId: customer.id } });
  return customer.id;
}

/** Close checkout pages this person left open, so only the newest can be paid. */
async function closeOpenCheckouts(userId: string, customerId: string): Promise<void> {
  const open = await stripeClient().checkout.sessions.list({
    customer: customerId,
    status: "open",
    limit: 100,
  });
  for (const session of open.data) {
    if (session.metadata?.["user_id"] !== userId) continue;
    try {
      await stripeClient().checkout.sessions.expire(session.id);
    } catch (error) {
      // Paid at this very moment: its subscription is found next. Still open means
      // it could be paid later, so stop here.
      const now = await stripeClient().checkout.sessions.retrieve(session.id);
      if (now.status === "open") throw error;
    }
  }
}

/**
 * Where the customer goes to pay: checkout, or the billing page when Stripe
 * already has a subscription that has not ended. Returns null when Stripe cannot
 * answer or another click is being handled, because guessing could leave someone
 * paying twice.
 *
 * Stripe decides, not `users.plan`: an operator grant never stops someone from
 * paying, and an update that has not arrived yet never sells a second plan.
 */
export async function startCheckout(input: {
  userId: string;
  teamId: string;
  interval: BillingInterval;
  priceId: string;
  origin: string;
}): Promise<string | null> {
  const open = async (tx: Prisma.TransactionClient): Promise<string | null> => {
    // One at a time per person, so two clicks cannot both see "no subscription".
    // The second is turned away, not queued: a queue would hold database connections.
    const [lock] = await tx.$queryRaw<{ locked: boolean }[]>`
      SELECT pg_try_advisory_xact_lock(hashtext(${"checkout:" + input.userId})) AS locked`;
    if (!lock?.locked) return null;
    try {
      const customerId = await ensureStripeCustomer(tx, input.userId);
      // Close first, then look: anything paid until now is in the list.
      await closeOpenCheckouts(input.userId, customerId);
      const subscriptions = await mokaraSubscriptions(customerId);
      if (subscriptions.some((sub) => !ENDED.has(sub.status)))
        return await createPortalSession(customerId, input.origin);
      // Any earlier subscription, ended or not, has used up the free month.
      const trial = startsFree(input.interval) && subscriptions.length === 0;
      return await createCheckoutSession({ ...input, customerId, trial });
    } catch (error) {
      // Caught in here so a customer created above is still saved.
      if (!(error instanceof Stripe.errors.StripeError)) throw error;
      log.warn(`billing: checkout not opened — ${billingFailureCode(error)}`);
      return null;
    }
  };
  try {
    return await prisma.$transaction(open, { isolationLevel: "ReadCommitted", timeout: 30_000 });
  } catch (error) {
    // Stripe took too long. A page made after this is never handed out.
    if (dbErrorInfo(error).code !== "P2028") throw error;
    log.warn("billing: checkout not opened — timed out");
    return null;
  }
}

/** Hosted Checkout in subscription mode. Returns the redirect URL; grants nothing. */
async function createCheckoutSession(input: {
  userId: string;
  teamId: string;
  customerId: string;
  /** From priceIdFor, never from the browser. */
  priceId: string;
  origin: string;
  trial: boolean;
}): Promise<string> {
  const session = await stripeClient().checkout.sessions.create({
    mode: "subscription",
    customer: input.customerId,
    client_reference_id: input.userId,
    line_items: [{ price: input.priceId, quantity: 1 }],
    // Both hashes carry the user so either webhook path can resolve them.
    metadata: { user_id: input.userId, team_id: input.teamId },
    // A card is still required, so the plan carries on after the free month.
    payment_method_collection: "always",
    subscription_data: {
      metadata: { user_id: input.userId, team_id: input.teamId, people_policy: "account" },
      ...(input.trial ? { trial_period_days: TRIAL_DAYS } : {}),
    },
    success_url: `${input.origin}/settings?checkout=success`,
    cancel_url: `${input.origin}/settings`,
  });
  if (!session.url) throw new Error("checkout session came back without a url");
  return session.url;
}

/** Stripe-hosted manage/cancel/change-card page (default portal configuration). */
export async function createPortalSession(
  customerId: string,
  origin: string,
  flow?: Stripe.BillingPortal.SessionCreateParams.FlowData
): Promise<string> {
  const session = await stripeClient().billingPortal.sessions.create({
    customer: customerId,
    return_url: `${origin}/settings`,
    ...(flow ? { flow_data: flow } : {}),
  });
  return session.url;
}

type PlanChange = { url: string } | { refused: "no_subscription" | "two_steps" | "unavailable" };

/**
 * The billing page, ready to confirm one change of plan or interval. It changes
 * nothing here: Stripe's update, or the sync on return, applies the result.
 */
export async function openPlanChange(input: {
  customerId: string;
  plan: PaidPlan;
  interval: BillingInterval;
  priceId: string;
  origin: string;
}): Promise<PlanChange> {
  const { customerId, plan, interval, priceId, origin } = input;
  try {
    const open = (await mokaraSubscriptions(customerId)).filter((sub) => !ENDED.has(sub.status));
    const [sub] = open;
    if (!sub) return { refused: "no_subscription" };
    const [item] = sub.items.data;
    const from = { plan: planForSubscription(sub), interval: intervalForSubscription(sub) };
    // Stripe cannot change these here, or there is nothing to change. The normal
    // page lets them pay, keep the subscription or drop a scheduled change first.
    if (
      open.length > 1 ||
      !item ||
      sub.items.data.length > 1 ||
      (sub.status !== "active" && sub.status !== "trialing") ||
      sub.schedule ||
      sub.cancel_at_period_end ||
      sub.cancel_at ||
      !from.plan ||
      !from.interval ||
      (from.plan === plan && from.interval === interval)
    )
      return { url: await createPortalSession(customerId, origin) };
    // Stripe delays a change when the price drops or the interval gets shorter. Pro
    // yearly to Starter monthly is both, but Starter yearly to Pro monthly would
    // delay an upgrade, and Pro monthly to Starter yearly would rush a downgrade.
    const both = from.plan !== plan && from.interval !== interval;
    const bigger = PLAN_IDS.indexOf(plan) > PLAN_IDS.indexOf(from.plan);
    if (both && bigger === (interval === "monthly")) return { refused: "two_steps" };
    const url = await createPortalSession(customerId, origin, {
      type: "subscription_update_confirm",
      subscription_update_confirm: {
        subscription: sub.id,
        items: [{ id: item.id, price: priceId, quantity: item.quantity ?? 1 }],
      },
      after_completion: { type: "redirect", redirect: { return_url: `${origin}/settings` } },
    });
    return { url };
  } catch (error) {
    // Includes a billing page that is not set up to allow this change.
    if (!(error instanceof Stripe.errors.StripeError)) throw error;
    log.warn(`billing: plan change not opened — ${error.type}`);
    return { refused: "unavailable" };
  }
}

function invoiceSubscriptionId(invoice: Stripe.Invoice): string | null {
  // v22 moved the link: invoice.parent.subscription_details.subscription.
  const details = invoice.parent?.subscription_details;
  if (!details) return null;
  const sub = details.subscription;
  return typeof sub === "string" ? sub : sub.id;
}

/**
 * The webhook dispatch. Unknown types are an ack-and-ignore (Stripe delivers
 * everything the endpoint subscribes to, and more will be added); a thrown
 * error becomes a 500 so Stripe retries — the handlers are idempotent
 * (re-fetch + apply), so retry is safe.
 */
export async function handleStripeEvent(event: Stripe.Event): Promise<void> {
  switch (event.type) {
    case "checkout.session.completed": {
      const userId = event.data.object.client_reference_id;
      if (userId) await syncBillingForUser(userId, "webhook");
      return;
    }
    case "customer.subscription.created":
    case "customer.subscription.updated":
    case "customer.subscription.deleted": {
      await applySubscriptionById(event.data.object.id);
      return;
    }
    case "invoice.paid":
    case "invoice.payment_failed": {
      const subscriptionId = invoiceSubscriptionId(event.data.object);
      if (subscriptionId) {
        const userId = await applySubscriptionById(subscriptionId);
        if (userId) {
          const observedAt = new Date(event.created * 1000);
          await prisma.user.updateMany({
            where: {
              id: userId,
              OR: [
                { billingInvoiceObservedAt: null },
                { billingInvoiceObservedAt: { lt: observedAt } },
              ],
            },
            data: {
              billingInvoiceStatus: event.type === "invoice.paid" ? "paid" : "payment_failed",
              billingInvoiceObservedAt: observedAt,
            },
          });
        }
      }
      return;
    }
    default:
      return;
  }
}
