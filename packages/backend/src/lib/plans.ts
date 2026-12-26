// PRD-11 Phase 1.1 — the ONE table that says what each tier gets. Caps are
// read from here by lib/entitlements.ts and by anything that displays a
// limit; nothing else in the codebase may hardcode a number. Phase 2 adds
// price identifiers to the same map (§7 2.1).
//
// Values are the PROPOSED ladder in PRD-11 §2/§5, signed off in Phase 0.

export const PLAN_IDS = ["free", "starter", "pro", "ultra"] as const;
export type Plan = (typeof PLAN_IDS)[number];

export type PlanLimits = {
  /** Free: members per workspace. Paid: unique people across all owned workspaces, including owner. */
  members: number;
  /** Team-kind workspaces one account may lead (personal containers are free). */
  teams: number;
  /** Total stored bytes across all personal/team workspaces owned by one account. */
  storageBytes: number;
  /** Bytes accepted for a single upload. */
  maxFileBytes: number;
  /** Repositories one connected user may keep active, across all installations. */
  githubRepositories: number;
};

// Binary multiples, deliberately: object storage bills decimal GB, so this
// keeps the enforced quota at or under what the tier advertises (1 GiB ≥ 1 GB
// would over-deliver; these are ceilings we pay for, not marketing numbers).
const KiB = 1024;
const MiB = 1024 * KiB;
const GiB = 1024 * MiB;

/** Fixed image cap for task/comment attachments, independent of plan. */
export const IMAGE_ATTACHMENT_MAX_BYTES = 3 * MiB;

/** Infinity = no cap. Every row is Infinity in every column. */
export const UNLIMITED: PlanLimits = {
  members: Infinity,
  teams: Infinity,
  storageBytes: Infinity,
  maxFileBytes: Infinity,
  githubRepositories: Infinity,
};

const FREE: PlanLimits = {
  members: 3,
  teams: 1,
  storageBytes: 1 * GiB,
  maxFileBytes: 25 * MiB,
  githubRepositories: 3,
};
const STARTER: PlanLimits = {
  members: 8,
  teams: 3,
  storageBytes: 10 * GiB,
  maxFileBytes: 100 * MiB,
  githubRepositories: 3,
};
const PRO: PlanLimits = {
  members: 25,
  teams: 10,
  storageBytes: 50 * GiB,
  maxFileBytes: 250 * MiB,
  githubRepositories: 10,
};
const ULTRA: PlanLimits = {
  members: 50,
  teams: 20,
  storageBytes: 200 * GiB,
  maxFileBytes: 1 * GiB,
  githubRepositories: 25,
};

// Plain lookup instead of Record<Plan, PlanLimits> indexing: `plan` arrives as
// a database TEXT, and a lookup by string with an explicit fallback beats a
// cast through the key type.
export function limitsFor(plan: string): PlanLimits {
  switch (plan) {
    case "starter":
      return STARTER;
    case "pro":
      return PRO;
    case "ultra":
      return ULTRA;
    default:
      // Unknown value reads as the TIGHTEST tier, never the loosest: a
      // database restored from before PRD-11, or a hand-edited row, must not
      // accidentally be unlimited. users_plan_check makes this unreachable in
      // normal operation.
      return FREE;
  }
}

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
export function effectivePlan(holder: PlanHolder): Plan {
  const graceOver = holder.graceUntil ? holder.graceUntil.getTime() <= Date.now() : false;
  const value = holder.planOverride ?? (graceOver ? "free" : holder.plan);
  switch (value) {
    case "starter":
      return "starter";
    case "pro":
      return "pro";
    case "ultra":
      return "ultra";
    default:
      return "free";
  }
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
}): "available" | "active" | "canceled" | null {
  if (!user.stripeCustomerId || user.billingStatus === "none") return "available";
  if (user.billingStatus !== "trialing") return null;
  return user.billingCancelAtPeriodEnd || user.billingCancelAt ? "canceled" : "active";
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
 * minted in the Dashboard — resolves to no plan and grants nothing. Adding a
 * price later = one entry here + one env price id in lib/billing.ts.
 */
export const PLAN_BY_PRICE_LOOKUP_KEY: Record<string, Plan> = {
  starter_monthly: "starter",
  starter_yearly: "starter",
  pro_monthly: "pro",
  pro_yearly: "pro",
};

/** The plans that have prices. Ultra has none yet. */
export type PricedPlan = "starter" | "pro";
export type BillingInterval = "monthly" | "yearly";

export function supportLimits(owner: PlanHolder) {
  switch (effectivePlan(owner)) {
    case "starter":
      return { sites: 1, tickets: 100 };
    case "pro":
      return { sites: 3, tickets: 500 };
    case "ultra":
      return { sites: 10, tickets: 2000 };
    default:
      return { sites: 0, tickets: 0 };
  }
}
