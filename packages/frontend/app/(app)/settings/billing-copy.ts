// The numbers on the Plan tab come from the API, which enforces the same ones.
// Two things don't: STARTER_PRICE and the two "Starter adds" rows, because no
// endpoint carries prices or perks. Keep them equal to the pricing page.
import type { BillingInfo, PlanCaps } from "@/lib/api";
import { fullDay } from "./settings-model";

export const STARTER_PRICE = "$4";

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

export function starterRows(plans: BillingInfo["plans"]): [string, string, string][] {
  const { free, starter } = plans as Partial<Record<string, PlanCaps>>;
  if (!free || !starter) return [];
  return [
    ["People", `${capNum(free.members)} per workspace`, `${capNum(starter.members)} in total`],
    ["Teams you own", capNum(free.teams), capNum(starter.teams)],
    ["Storage", bytesText(free.storage_bytes), bytesText(starter.storage_bytes)],
    ["Largest file", bytesText(free.file_bytes), bytesText(starter.file_bytes)],
    ["Support form for customers", "No", "1 website"],
    ["Priority support", "No", "Yes"],
  ];
}
