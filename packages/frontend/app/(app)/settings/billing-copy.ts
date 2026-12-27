// Words for the Plan tab. The numbers come from the API, which enforces the same
// ones, and the rows from lib/plan-facts.ts, which the pricing page uses too.
import type { BillingInfo, PlanCaps } from "@/lib/api";
import { planFacts } from "@/lib/plan-facts";
import { bytesText, fullDay } from "@mokara/shared/format";
import { priceText } from "@mokara/shared/plan-offer";
import {
  BILLING_INTERVALS,
  isPaidPlan,
  PAID_PLANS,
  planName,
  type PaidPlan,
  type PlanChoice,
} from "@mokara/shared/plans";

/** What can be bought here. A server too old to say sells the first one monthly. */
export function planChoices(options: BillingInfo["purchase_options"]): PlanChoice[] {
  if (!options) return PAID_PLANS.slice(0, 1).map((plan) => ({ plan, interval: "monthly" }));
  return PAID_PLANS.flatMap((plan) =>
    BILLING_INTERVALS.filter((interval) => options[plan]?.[interval]).map((interval) => ({
      plan,
      interval,
    }))
  );
}

/** The choice to show after picking a plan or an interval, if it can be bought. */
export function pickChoice(
  choices: PlanChoice[],
  current: PlanChoice,
  change: Partial<PlanChoice>
): PlanChoice {
  const wanted = { ...current, ...change };
  return (
    choices.find((c) => c.plan === wanted.plan && c.interval === wanted.interval) ??
    choices.find((c) => (change.plan ? c.plan === change.plan : c.interval === change.interval)) ??
    current
  );
}

/** Null means the plan has no limit. */
export function capNum(n: number | null): string {
  return n === null ? "No limit" : String(n);
}

export function capBytes(bytes: number | null): string {
  if (bytes === null) return "No limit";
  return bytes === 0 ? "0 MB" : bytesText(bytes);
}

/** A server that runs without payments has no limits at all. */
export function isUnlimited({ caps, billing_configured }: BillingInfo) {
  return !billing_configured && Object.values(caps).every((cap) => cap === null);
}

/** The server answers Free once the days after a failed payment are over. */
export function paymentNote(plan: string, graceUntil: string) {
  return plan === "free"
    ? "You’re on the Free limits now, and nothing was deleted. Update your card to get your plan back."
    : `${planName(plan)} stays on until ${fullDay(graceUntil)}. Update your card to keep it.`;
}

export function planNote(billing: BillingInfo) {
  if (billing.period_end) {
    const day = fullDay(billing.period_end);
    if (billing.trial === "canceled") return `Free until ${day}. You won’t be charged.`;
    if (billing.ends_at) return `Ends on ${fullDay(billing.ends_at)}. You won’t be charged again.`;
    if (billing.trial !== "active") return `Renews on ${day}`;
    const { plan, billing_interval: interval } = billing;
    return isPaidPlan(plan) && interval
      ? `Free until ${day}, then ${priceText({ plan, interval })}`
      : `Free until ${day}`;
  }
  return billing.plan === "free" && !billing.grace_until ? "No card needed" : null;
}

const inTable = (value: string | boolean) =>
  value === true ? "Included" : value === false ? "Not included" : value;

/** Free beside a paid plan, with the same rows as the pricing page. */
export function planRows(plans: BillingInfo["plans"], plan: PaidPlan): [string, string, string][] {
  const { free, [plan]: paid } = plans as Partial<Record<string, PlanCaps>>;
  if (!free || !paid) return [];
  const included = new Map(planFacts("free", free));
  return planFacts(plan, paid).map(([label, value]) => [
    label,
    inTable(included.get(label) ?? false),
    inTable(value),
  ]);
}
