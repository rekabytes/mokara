// The numbers on the Plan tab come from the API, which enforces the same ones.
// Prices and the "Priority support" row don't, because no endpoint carries them.
// Keep them equal to the pricing page and to Stripe.
import type { BillingInfo, PlanCaps } from "@/lib/api";
import { fullDay } from "./settings-model";

export type PaidPlan = "starter" | "pro";
export type BillingInterval = "monthly" | "yearly";
export type PlanChoice = { plan: PaidPlan; interval: BillingInterval };

const MONTHLY_USD: Record<PaidPlan, number> = { starter: 4, pro: 15 };

/** A year costs ten months. */
export function priceText({ plan, interval }: PlanChoice): string {
  const usd = MONTHLY_USD[plan];
  return interval === "yearly" ? `$${usd * 10} a year` : `$${usd} a month`;
}

/** What can be bought here. A server too old to say sells Starter monthly. */
export function planChoices(options: BillingInfo["purchase_options"]): PlanChoice[] {
  if (!options) return [{ plan: "starter", interval: "monthly" }];
  const plans: PaidPlan[] = ["starter", "pro"];
  const intervals: BillingInterval[] = ["monthly", "yearly"];
  return plans.flatMap((plan) =>
    intervals
      .filter((interval) => options[plan]?.[interval])
      .map((interval) => ({ plan, interval }))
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

export function capWord(plan: string): string {
  return plan.charAt(0).toUpperCase() + plan.slice(1);
}

/** Null means the plan has no limit. */
export function capNum(n: number | null): string {
  return n === null ? "No limit" : String(n);
}

export function bytesText(bytes: number | null): string {
  if (bytes === null) return "No limit";
  if (bytes === 0) return "0 MB";
  const unit = Math.min(3, Math.floor(Math.log(bytes) / Math.log(1024)));
  const value = new Intl.NumberFormat("en", { maximumFractionDigits: 1 }).format(
    bytes / 1024 ** unit
  );
  return `${value} ${["B", "KB", "MB", "GB"][unit]}`;
}

/** A server that runs without payments has no limits at all. */
export function isUnlimited({ caps, billing_configured }: BillingInfo) {
  return !billing_configured && Object.values(caps).every((cap) => cap === null);
}

/** The server answers Free once the days after a failed payment are over. */
export function paymentNote(plan: string, graceUntil: string) {
  return plan === "free"
    ? "You’re on the Free limits now, and nothing was deleted. Update your card to get your plan back."
    : `${capWord(plan)} stays on until ${fullDay(graceUntil)}. Update your card to keep it.`;
}

export function planNote(billing: BillingInfo) {
  if (billing.period_end) return `Renews on ${fullDay(billing.period_end)}`;
  return billing.plan === "free" && !billing.grace_until ? "No card needed" : null;
}

export function planRows(plans: BillingInfo["plans"], plan: PaidPlan): [string, string, string][] {
  const { free, [plan]: paid } = plans as Partial<Record<string, PlanCaps>>;
  if (!free || !paid) return [];
  const rows: [string, string, string][] = [
    ["People", `${capNum(free.members)} per workspace`, `${capNum(paid.members)} in total`],
    ["Teams you own", capNum(free.teams), capNum(paid.teams)],
    ["Storage", bytesText(free.storage_bytes), bytesText(paid.storage_bytes)],
    ["Largest file", bytesText(free.file_bytes), bytesText(paid.file_bytes)],
  ];
  const { github_repositories: freeRepos = null } = free;
  const { github_repositories: repos = null, support_sites: sites = null } = paid;
  if (freeRepos !== null && repos !== null && repos !== freeRepos)
    rows.push(["Active GitHub repositories", capNum(freeRepos), capNum(repos)]);
  if (sites)
    rows.push(["Support form for customers", "No", `${sites} website${sites === 1 ? "" : "s"}`]);
  rows.push(["Priority support", "No", "Yes"]);
  return rows;
}
