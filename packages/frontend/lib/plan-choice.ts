// The address that carries a picked plan from the pricing page through sign-up to
// checkout. The plans and their prices are in @mokara/shared/plans.
import { BILLING_INTERVALS, isPaidPlan, type PlanChoice } from "@mokara/shared/plans";

/** Settings opens checkout from here when the free month is still available. */
export function startPath({ plan, interval }: PlanChoice): string {
  return `/settings?start=${plan}-${interval}`;
}

export function signupToStart(choice: PlanChoice): string {
  return `/signup?from=${encodeURIComponent(startPath(choice))}`;
}

/** The pick in an address made by startPath, or null. */
export function startChoice(address: string | null | undefined): PlanChoice | null {
  const start = new URLSearchParams(address?.split("?")[1]).get("start") ?? "";
  const [plan = "", every, ...rest] = start.split("-");
  const interval = BILLING_INTERVALS.find((known) => known === every);
  return isPaidPlan(plan) && interval && rest.length === 0 ? { plan, interval } : null;
}
