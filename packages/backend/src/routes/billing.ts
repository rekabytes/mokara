import { Hono } from "hono";
import type Stripe from "stripe";
import { prisma } from "../db.ts";
import { billingConfigured, checkoutConfigured, env } from "../env.ts";
import {
  createPortalSession,
  handleStripeEvent,
  openPlanChange,
  priceIdFor,
  purchaseOptions,
  startCheckout,
  stripeClient,
  syncBillingForUser,
} from "../lib/billing.ts";
import { usedBytesOfOwner } from "../lib/quota.ts";
import {
  githubRepositoryLimit,
  limitsOfUser,
  memberScopeForOwner,
  peopleUsedByOwner,
} from "../lib/entitlements.ts";
import {
  effectivePlan,
  limitsFor,
  PLAN_IDS,
  publicCap,
  supportLimits as planSupportLimits,
  trialState,
  type PlanLimits,
} from "../lib/plans.ts";
import { supportLimits } from "../lib/support.ts";
import { getTeamRole } from "../lib/team-membership.ts";
import { checkoutSchema } from "../lib/validation.ts";
import type { Vars } from "../middleware/auth.ts";

// PRD-11 Phase 2 routes. Two apps because the webhook is the one billing
// surface that is NOT session-authed: `billingWebhook` mounts on the public
// api before the authed sub-app (its signature check is the auth), while
// `billingRoutes` mounts with everything else that needs the cookie.
//
// Every route answers honestly when billing is off: self-hosted instances
// (the published default) never mounted these at all pre-Phase-2 — now they
// mount only on `hosted`, and `GET /me/billing` answers everywhere so the
// settings tile can render the plan truthfully either way.

export const billingRoutes = new Hono<{ Variables: Vars }>();
export const billingWebhook = new Hono();

/** The browser's Origin survives our same-origin proxy; the request URL only
 *  knows the backend's own address — which would strand the checkout return. */
function publicOrigin(c: {
  req: { header: (n: string) => string | undefined; url: string };
}): string {
  return c.req.header("origin") ?? new URL(c.req.url).origin;
}

function planCaps(limits: PlanLimits, support: { sites: number; tickets: number }) {
  return {
    members: publicCap(limits.members),
    teams: publicCap(limits.teams),
    storage_bytes: publicCap(limits.storageBytes),
    file_bytes: publicCap(limits.maxFileBytes),
    github_repositories: publicCap(limits.githubRepositories),
    support_sites: publicCap(support.sites),
    support_tickets: publicCap(support.tickets),
  };
}

// GET /me/billing — the settings tile's payload. Plan + billing state + the
// caller's caps, in one read. `billing_configured`/`checkout_configured` tell
// the UI whether Upgrade/Manage buttons can possibly work.
billingRoutes.get("/me/billing", async (c) => {
  const userId = c.get("userId");
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      plan: true,
      planOverride: true,
      peoplePolicy: true,
      periodEnd: true,
      graceUntil: true,
      billingInterval: true,
      billingStatus: true,
      billingCancelAtPeriodEnd: true,
      billingCancelAt: true,
      stripeCustomerId: true,
    },
  });
  if (!user) {
    return c.json({ error: "not_found", message: "user not found" }, 404);
  }
  const limits = await limitsOfUser(userId);
  const storageUsed = await usedBytesOfOwner(userId);
  return c.json({
    // The tier the account actually gets: an operator grant wins over Stripe's
    // column (effectivePlan). The frontend renders this word and the caps below,
    // so both come from the same resolution and cannot drift apart.
    plan: effectivePlan(user),
    billing_configured: billingConfigured,
    checkout_configured: checkoutConfigured,
    has_subscription: user.stripeCustomerId !== null,
    period_end: user.periodEnd ? user.periodEnd.toISOString() : null,
    // An operator grant stays on whatever happens to the payment, so there is
    // no date to warn about.
    grace_until:
      user.graceUntil && user.planOverride === null ? user.graceUntil.toISOString() : null,
    billing_interval: user.billingInterval,
    purchase_options: purchaseOptions(),
    // The one free month: still to use, running, or running and already canceled.
    trial: billingConfigured ? trialState(user) : null,
    storage: { scope: "account", used_bytes: storageUsed },
    people: {
      scope: memberScopeForOwner(user),
      used: memberScopeForOwner(user) === "account" ? await peopleUsedByOwner(userId) : null,
      limit: publicCap(limits.members),
    },
    caps: planCaps(
      { ...limits, githubRepositories: await githubRepositoryLimit(userId) },
      supportLimits(user)
    ),
    // The whole tier ladder, from the one table. The settings tile renders
    // "what the next tier unlocks" from this — numbers are never hardcoded
    // in the UI, so display and enforcement can't drift apart. Raw tiers,
    // not DEPLOY_MODE-filtered: on self-hosted the pitch is hidden anyway.
    plans: Object.fromEntries(
      PLAN_IDS.map((id) => [
        id,
        planCaps(
          limitsFor(id),
          planSupportLimits({ plan: id, planOverride: null, graceUntil: null })
        ),
      ])
    ),
  });
});

type Choice = Pick<Parameters<typeof openPlanChange>[0], "plan" | "interval" | "priceId">;
type Refusal = { status: 400 | 409; error: string; message: string };

/** The plan and interval in a request body, with the server's own price for them. */
function readChoice(body: string): Choice | Refusal {
  let value: unknown;
  try {
    value = JSON.parse(body);
  } catch {
    // Not JSON: the schema refuses it below.
  }
  const parsed = checkoutSchema.safeParse(value);
  if (!parsed.success) {
    const message = parsed.error.issues[0]?.message ?? "Choose a plan and how often to pay.";
    return { status: 400, error: "invalid_input", message };
  }
  const { plan, interval } = parsed.data;
  if (plan === "ultra")
    return { status: 409, error: "plan_unavailable", message: "Ultra isn’t available yet." };
  const priceId = priceIdFor(plan, interval);
  if (priceId) return { plan, interval, priceId };
  const name = plan === "pro" ? "Pro" : "Starter";
  return {
    status: 409,
    error: "plan_unavailable",
    message: `${name} isn’t available with ${interval} billing yet.`,
  };
}

/** The web app's Upgrade button sends no body, which means this. */
const STARTER_MONTHLY = JSON.stringify({ plan: "starter", interval: "monthly" });

// POST /teams/:id/billing/checkout — leader-only, per PRD §2.2. Takes a plan and
// an interval; the price comes from the server's own settings. Returns the
// Stripe-hosted redirect, which is the billing page for someone who already has a
// subscription; grants NOTHING (the webhook / sync do that).
billingRoutes.post("/teams/:id/billing/checkout", async (c) => {
  const userId = c.get("userId");
  const teamId = c.req.param("id")!;
  if (!billingConfigured) {
    return c.json(
      { error: "billing_not_configured", message: "billing is not enabled on this instance" },
      409
    );
  }
  const role = await getTeamRole(userId, teamId);
  if (!role) {
    return c.json({ error: "forbidden", message: "not a member of this team" }, 403);
  }
  if (role !== "owner") {
    return c.json({ error: "owner_only", message: "only the workspace leader can subscribe" }, 403);
  }
  const choice = readChoice((await c.req.text()) || STARTER_MONTHLY);
  if ("error" in choice)
    return c.json({ error: choice.error, message: choice.message }, choice.status);
  const { priceId } = choice;
  const url = await startCheckout({ userId, teamId, priceId, origin: publicOrigin(c) });
  if (!url) {
    return c.json(
      {
        error: "checkout_unavailable",
        message: "Checkout couldn’t be opened, so nothing was charged. Try again in a moment.",
      },
      503
    );
  }
  return c.json({ url });
});

// POST /me/billing/portal — Stripe-hosted manage/cancel/change-card page.
// With a plan and an interval in the body, it opens ready to confirm that change.
billingRoutes.post("/me/billing/portal", async (c) => {
  const userId = c.get("userId");
  if (!billingConfigured) {
    return c.json(
      { error: "billing_not_configured", message: "billing is not enabled on this instance" },
      409
    );
  }
  const body = await c.req.text();
  const choice = body ? readChoice(body) : null;
  if (choice && "error" in choice)
    return c.json({ error: choice.error, message: choice.message }, choice.status);
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { stripeCustomerId: true },
  });
  if (!user?.stripeCustomerId) {
    return c.json(
      { error: "no_subscription", message: "no billing account yet — upgrade first" },
      409
    );
  }
  const customerId = user.stripeCustomerId;
  const origin = publicOrigin(c);
  if (!choice) return c.json({ url: await createPortalSession(customerId, origin) });
  const change = await openPlanChange({ customerId, origin, ...choice });
  if ("url" in change) return c.json({ url: change.url });
  switch (change.refused) {
    case "no_subscription":
      return c.json(
        { error: "no_subscription", message: "Choose a plan to subscribe first." },
        409
      );
    case "two_steps":
      return c.json(
        {
          error: "plan_change_two_steps",
          message: "Change the plan first, then switch between monthly and yearly.",
        },
        409
      );
    case "unavailable":
      return c.json(
        {
          error: "plan_change_unavailable",
          message:
            "The billing page couldn’t be opened, so nothing changed. Try again in a moment.",
        },
        503
      );
  }
});

// POST /me/billing/sync — the webhook's understudy. The settings tile calls
// it on mount: after a checkout return (and in local dev, where Stripe cannot
// reach localhost) it re-reads this user's subscriptions and applies the same
// mapping the webhook applies. No-op without billing config or a customer.
billingRoutes.post("/me/billing/sync", async (c) => {
  const userId = c.get("userId");
  if (billingConfigured) await syncBillingForUser(userId);
  return c.body(null, 204);
});

// POST /billing/webhook — public, mounted BEFORE the authed sub-app. The
// signature IS the authentication: raw body + Stripe-Signature + the
// endpoint secret, verified through the SDK. Handler errors bubble to a 500
// on purpose — Stripe retries, and every handler re-fetches before applying,
// so delivery is idempotent.
billingWebhook.post("/webhook", async (c) => {
  if (!billingConfigured) {
    return c.json(
      { error: "billing_not_configured", message: "billing is not enabled on this instance" },
      409
    );
  }
  const signature = c.req.header("stripe-signature");
  if (!signature) {
    return c.json({ error: "invalid_input", message: "missing stripe-signature header" }, 400);
  }
  const raw = await c.req.text();
  let event: Stripe.Event;
  try {
    event = await stripeClient().webhooks.constructEventAsync(
      raw,
      signature,
      env.STRIPE_WEBHOOK_SECRET
    );
  } catch {
    return c.json(
      { error: "invalid_signature", message: "webhook signature verification failed" },
      400
    );
  }
  await handleStripeEvent(event);
  return c.json({ received: true });
});
