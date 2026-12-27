// Every plan Mokara has, once. The server enforces these limits, checkout sells
// these plans, and the pricing page, Settings, sign-up, the guides and the admin
// console all read this list. docs/development/single-source.md says how to add one.
import { inWords } from "./format.ts";
import { GiB, MiB } from "./limits.ts";

type PlanEntry = {
  id: string;
  name: string;
  /** US dollars a month. The amount charged is the one on the Stripe price. */
  monthlyUsd: number;
  /**
   * Open plans get a card, a way to buy and a Stripe price. Never close a plan
   * people have paid for: the server would stop recognising its price and move
   * them to Free. To stop selling it, empty its price in the server's settings.
   */
  open: boolean;
  tagline: string;
  /** "workspace": the limit is for each one. "account": everyone counts once. */
  peoplePer: "workspace" | "account";
  /** What a higher plan does not repeat, beyond the limits below. */
  prioritySupport: boolean;
  limits: {
    /** People, the owner included. */
    members: number;
    /** Team workspaces one account may own. The personal one is extra. */
    teams: number;
    /** All files in every workspace the account owns. */
    storageBytes: number;
    /** One upload. */
    maxFileBytes: number;
    /** GitHub repositories switched on at a time. */
    githubRepositories: number;
    /** Websites with a support form. */
    supportSites: number;
    /** New support tickets a month. */
    supportTickets: number;
  };
};

const FREE_PEOPLE = 3;

/** Smallest first. The order is the order everywhere. */
export const PLANS = [
  {
    id: "free",
    name: "Free",
    monthlyUsd: 0,
    open: true,
    tagline: `A real workspace for up to ${inWords(FREE_PEOPLE)} people.`,
    peoplePer: "workspace",
    prioritySupport: false,
    limits: {
      members: FREE_PEOPLE,
      teams: 1,
      storageBytes: 1 * GiB,
      maxFileBytes: 25 * MiB,
      githubRepositories: 3,
      supportSites: 0,
      supportTickets: 0,
    },
  },
  {
    id: "starter",
    name: "Starter",
    monthlyUsd: 4,
    open: true,
    tagline: "For small teams that need more room.",
    peoplePer: "account",
    prioritySupport: true,
    limits: {
      members: 8,
      teams: 3,
      storageBytes: 10 * GiB,
      maxFileBytes: 100 * MiB,
      githubRepositories: 3,
      supportSites: 1,
      supportTickets: 100,
    },
  },
  {
    id: "pro",
    name: "Pro",
    monthlyUsd: 15,
    open: true,
    tagline: "For bigger teams with more projects running.",
    peoplePer: "account",
    prioritySupport: true,
    limits: {
      members: 25,
      teams: 10,
      storageBytes: 50 * GiB,
      maxFileBytes: 250 * MiB,
      githubRepositories: 10,
      supportSites: 3,
      supportTickets: 500,
    },
  },
  {
    id: "ultra",
    name: "Ultra",
    monthlyUsd: 29,
    open: false,
    tagline: "For companies running many teams.",
    peoplePer: "account",
    prioritySupport: true,
    limits: {
      members: 50,
      teams: 20,
      storageBytes: 200 * GiB,
      maxFileBytes: 1 * GiB,
      githubRepositories: 25,
      supportSites: 10,
      supportTickets: 2000,
    },
  },
] as const satisfies readonly PlanEntry[];

type Entry = (typeof PLANS)[number];
export type PlanId = Entry["id"];
/** The plans that can be bought. Opening one makes the server ask for its price. */
export type PaidPlan = Exclude<Extract<Entry, { open: true }>["id"], "free">;
export type PlanLimits = PlanEntry["limits"];
/** A plan as a plain record, for code that treats them all alike. */
export type PlanInfo = Omit<PlanEntry, "id"> & { id: PlanId };

const ALL: readonly PlanInfo[] = PLANS;
export const PLAN_IDS = ids(PLANS);
export const FREE_PLAN: PlanInfo = PLANS[0];

export const isPlan = (value: string): value is PlanId => ALL.some((plan) => plan.id === value);
export const isPaidPlan = (value: string): value is PaidPlan =>
  ALL.some((plan) => plan.id === value && plan.open && plan.monthlyUsd > 0);
export const PAID_PLANS: readonly PaidPlan[] = PLAN_IDS.filter(isPaidPlan);

/** An unknown value reads as Free, the tightest plan, and never as unlimited. */
export function planInfo(id: string): PlanInfo {
  return ALL.find((plan) => plan.id === id) ?? FREE_PLAN;
}
export const planName = (id: string): string => planInfo(id).name;

export const BILLING_INTERVALS = ["monthly", "yearly"] as const;
export type BillingInterval = (typeof BILLING_INTERVALS)[number];
export type PlanChoice = { plan: PaidPlan; interval: BillingInterval };

/** Months paid for in a year. The other two are free. */
export const YEAR_COSTS_MONTHS = 10;
export const FREE_YEAR_MONTHS = 12 - YEAR_COSTS_MONTHS;

/** The first paid plan an account starts is free for this long, once. */
export const TRIAL_DAYS = 30;
export const TRIAL_TEXT = "1 month free";
/** A paid plan stays on this long after a payment fails. */
export const GRACE_DAYS = 7;

export const TRIAL_STATES = ["available", "active", "canceled"] as const;
export type TrialState = (typeof TRIAL_STATES)[number];

/** Stripe finds a plan by its price's lookup key, so the key names both. */
export type PriceKey = `${PaidPlan}_${BillingInterval}`;
export const priceKey = (plan: PaidPlan, interval: BillingInterval): PriceKey =>
  `${plan}_${interval}`;

/** "$4 a month" or "$40 a year". */
export function priceText({ plan, interval }: PlanChoice): string {
  const usd = planInfo(plan).monthlyUsd;
  return interval === "yearly" ? `$${usd * YEAR_COSTS_MONTHS} a year` : `$${usd} a month`;
}

/** "Starter or Pro", from the plans that can be bought. */
export function paidPlanNames(joiner: "and" | "or"): string {
  const names = PAID_PLANS.map(planName);
  const last = names.at(-1) ?? "";
  return names.length < 2 ? last : `${names.slice(0, -1).join(", ")} ${joiner} ${last}`;
}

function ids<const T extends readonly { id: string }[]>(list: T) {
  return list.map((item) => item.id) as { [K in keyof T]: T[K]["id"] };
}
