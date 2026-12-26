// A paid plan and how often to pay for it, and the address that carries the pick
// from the pricing page through sign-up to checkout.
export type PaidPlan = "starter" | "pro";
export type BillingInterval = "monthly" | "yearly";
export type PlanChoice = { plan: PaidPlan; interval: BillingInterval };

const MONTHLY_USD: Record<PaidPlan, number> = { starter: 4, pro: 15 };

/** A year costs ten months. */
export function priceText({ plan, interval }: PlanChoice): string {
  const usd = MONTHLY_USD[plan];
  return interval === "yearly" ? `$${usd * 10} a year` : `$${usd} a month`;
}

/** Settings opens checkout from here when the free month is still available. */
export function startPath({ plan, interval }: PlanChoice): string {
  return `/settings?start=${plan}-${interval}`;
}

export function signupToStart(choice: PlanChoice): string {
  return `/signup?from=${encodeURIComponent(startPath(choice))}`;
}

/** The pick in an address made by startPath, or null. */
export function startChoice(address: string | null | undefined): PlanChoice | null {
  const query = address?.split("?")[1];
  const match = /^(starter|pro)-(monthly|yearly)$/.exec(
    new URLSearchParams(query).get("start") ?? ""
  );
  return match ? { plan: match[1] as PaidPlan, interval: match[2] as BillingInterval } : null;
}
