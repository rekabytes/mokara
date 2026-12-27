// What an account may use. The plans and their limits are in @mokara/shared/plans;
// this file adds what only the server knows: grants, failed payments and older
// accounts. Read limits from here and never write a number.
import {
  BILLING_INTERVALS,
  isPlan,
  PAID_PLANS,
  planInfo,
  priceKey,
  type PlanId,
  type PlanLimits,
  type TrialState,
} from "@mokara/shared/plans";

/** Infinity = no cap. Every row is Infinity in every column. */
export const UNLIMITED: PlanLimits = {
  members: Infinity,
  teams: Infinity,
  storageBytes: Infinity,
  maxFileBytes: Infinity,
  githubRepositories: Infinity,
  supportSites: Infinity,
  supportTickets: Infinity,
};

/** `plan` arrives as database text. An unknown one gets the tightest limits. */
export const limitsFor = (plan: string): PlanLimits => planInfo(plan).limits;

/**
 * The columns that decide a tier: what Stripe says (`users.plan`, written
 * only by lib/billing.ts) and any operator grant (`users.plan_override`, written
 * only by routes/admin.ts), and when a failed payment's grace period ends
 * (`users.grace_until`, also written only by lib/billing.ts).
 *
 * Every tier read takes this shape on purpose, so TypeScript forces each call
 * site to select ALL of them: a site holding only the raw plan cannot compile.
 * That is the guard against the trap this repo has already paid for once —
 * enforcement and display resolving a different switch than each other.
 */
export type PlanHolder = {
  plan: string;
  planOverride: string | null;
  graceUntil: Date | null;
};
export type PeoplePlanHolder = PlanHolder & { peoplePolicy: string };

/** Preserve the complete legacy membership/workspace allowance, including Ultra. */
export function limitsForOwner(holder: PeoplePlanHolder): PlanLimits {
  const plan = effectivePlan(holder);
  const limits = limitsFor(plan);
  return holder.peoplePolicy === "legacy" && plan === "ultra"
    ? { ...limits, members: Infinity, teams: Infinity }
    : limits;
}

/**
 * The tier that actually applies: an operator grant wins over what Stripe says.
 *
 * Money still decides for anyone paying, just one level up — applying a
 * subscription that resolves to a known tier clears the grant (lib/billing.ts),
 * so this precedence can only ever favour an operator over a *non*-paying
 * account. Unknown values fall back to the tightest tier, exactly like limitsFor.
 *
 * Once a failed payment's grace period is over, the Free limits apply until
 * payment succeeds. The paid plan stays in `users.plan`, so nothing has to run at
 * that moment and paying brings it back. A grant is not affected.
 */
export function effectivePlan(holder: PlanHolder): PlanId {
  const graceOver = holder.graceUntil ? holder.graceUntil.getTime() <= Date.now() : false;
  const value = holder.planOverride ?? (graceOver ? "free" : holder.plan);
  return isPlan(value) ? value : "free";
}

/**
 * Where this account is with its one free month. Only for showing: checkout asks
 * Stripe before it gives one. Null means it was used, or nobody has checked yet.
 */
export function trialState(user: {
  stripeCustomerId: string | null;
  billingStatus: string | null;
  billingCancelAtPeriodEnd: boolean | null;
  billingCancelAt: Date | null;
}): TrialState | null {
  if (!user.stripeCustomerId || user.billingStatus === "none") return "available";
  if (user.billingStatus !== "trialing") return null;
  return user.billingCancelAtPeriodEnd || user.billingCancelAt ? "canceled" : "active";
}

/** The day a canceled subscription stops, or null while it keeps renewing. */
export function subscriptionEnd(user: {
  periodEnd: Date | null;
  billingCancelAtPeriodEnd: boolean | null;
  billingCancelAt: Date | null;
}): Date | null {
  return user.billingCancelAt ?? (user.billingCancelAtPeriodEnd ? user.periodEnd : null);
}

/**
 * Infinity is a code-side sentinel; JSON has no such literal, so anything
 * crossing to the client reports `null` for "no cap".
 */
export function publicCap(cap: number): number | null {
  return Number.isFinite(cap) ? cap : null;
}

/**
 * PRD-11 Phase 2: the ONLY price→plan trust boundary. The webhook (and the
 * sync endpoint) resolve a subscription's plan from its price's lookup_key;
 * a price not listed here — the account's OTHER products, anything hand-
 * minted in the Dashboard — resolves to no plan and grants nothing. It lists
 * the plans that can be bought, and lib/billing.ts holds their price ids.
 */
const PLAN_BY_PRICE_KEY = new Map<string, PlanId>(
  PAID_PLANS.flatMap((plan) =>
    BILLING_INTERVALS.map((interval) => [priceKey(plan, interval), plan] as const)
  )
);
export const planForPriceKey = (key: string): PlanId | null => PLAN_BY_PRICE_KEY.get(key) ?? null;
