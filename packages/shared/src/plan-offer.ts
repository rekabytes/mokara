// What someone pays when they start a paid plan, in words, once. Settings, the
// pricing page, sign-up and the Terms show these sentences and checkout follows
// `startsFree`, so no page can promise something else. Don't write one in a page.
import { fullDay, inWords } from "./format.ts";
import {
  FREE_PLAN,
  PAID_PLANS,
  paidPlanNames,
  planInfo,
  planName,
  type BillingInterval,
  type PaidPlan,
  type PlanChoice,
} from "./plans.ts";

/** Months paid for in a year. The other two are free. */
const YEAR_COSTS_MONTHS = 10;
const FREE_YEAR_MONTHS = 12 - YEAR_COSTS_MONTHS;
const YEAR_FREE = `${FREE_YEAR_MONTHS} months free`;

/** An account's first paid plan is free for this long, once, if it is paid monthly. */
export const TRIAL_DAYS = 30;
const MONTH_FREE = "1 month free";

/** Yearly plans have their own free months, so they are paid on the first day. */
export const startsFree = (interval: BillingInterval): boolean => interval === "monthly";

const monthPrice = (plan: PaidPlan) => `$${planInfo(plan).monthlyUsd}`;
const yearPrice = (plan: PaidPlan) => `$${planInfo(plan).monthlyUsd * YEAR_COSTS_MONTHS}`;
const twelveMonths = (plan: PaidPlan) => `$${planInfo(plan).monthlyUsd * 12}`;

/** "$4 a month" or "$40 a year". */
export const priceText = ({ plan, interval }: PlanChoice): string =>
  interval === "yearly" ? `${yearPrice(plan)} a year` : `${monthPrice(plan)} a month`;

export const INTERVAL_LABELS: Record<BillingInterval, string> = {
  monthly: "Monthly",
  yearly: `Yearly, ${YEAR_FREE}`,
};

type Offer = {
  /** "Starter yearly", and what is free about it, when something is. */
  name: string;
  free: string | null;
  detail: string;
  /** The button that opens Stripe's page. */
  action: string;
  /** Sign-up: what comes after the account. */
  next: string;
  /** Sign-up: beside the form. */
  promise: string;
};

/** `canStartFree`: the account has not had a paid plan yet. */
export function planOffer(choice: PlanChoice, canStartFree: boolean, today: Date): Offer {
  const { plan, interval } = choice;
  const name = `${planName(plan)} ${interval}`;
  if (!startsFree(interval)) {
    const price = yearPrice(plan);
    const saving = `for 12 months, instead of ${twelveMonths(plan)}.`;
    return {
      name,
      free: YEAR_FREE,
      detail: `${price} today ${saving}`,
      action: `Pay ${price} for 1 year`,
      next: `Next, you’ll pay on Stripe. ${price} today for 12 months.`,
      promise: `Pay ${price} ${saving}`,
    };
  }
  if (!canStartFree) {
    const detail = `${priceText(choice)}. Cancel whenever you like.`;
    const action = `Upgrade to ${planName(plan)}`;
    return { name, free: null, detail, action, next: detail, promise: detail };
  }
  const end = new Date(today);
  end.setDate(end.getDate() + TRIAL_DAYS);
  const pay = `$0 today, then ${priceText(choice)} from ${fullDay(end)}.`;
  return {
    name,
    free: MONTH_FREE,
    detail: `${pay} Cancel before then and you pay nothing.`,
    action: `Start ${MONTH_FREE}`,
    next: `Next, you’ll add a card on Stripe. ${pay}`,
    promise: `Cancel in the first ${TRIAL_DAYS} days and you pay nothing. Your account stays, on the ${FREE_PLAN.name} plan.`,
  };
}

/** The pricing page. */
export const PRICING_OFFER = {
  monthlyAction: `Start ${MONTH_FREE}`,
  /** Beside the price: "1 month free, then about RM 16.33 a month". */
  monthlyThen: (estimate: string) => `${MONTH_FREE}, then about ${estimate} a month`,
  yearlyAction: (plan: PaidPlan) => `Or pay ${yearPrice(plan)} for a year, ${YEAR_FREE}`,
  finePrint: `The free month is for monthly plans. It’s ${TRIAL_DAYS} days, once per account, and needs a card. Cancel before it ends and you pay nothing. Yearly plans get ${YEAR_FREE} instead, and are charged on the day you buy.`,
  closing: `Try ${paidPlanNames("or")} free for a month when your team grows.`,
  monthlyQuestion: {
    question: "How does the free month work?",
    answer: `Choose ${paidPlanNames("or")}, pay monthly, and add a card. You pay nothing for ${TRIAL_DAYS} days, then Stripe charges the plan’s price every month. If you cancel before the ${TRIAL_DAYS} days are over, you pay nothing and your account moves to ${FREE_PLAN.name}. Each account gets one free month, on its first paid plan. Yearly plans get ${YEAR_FREE} instead.`,
  },
  yearlyQuestion: {
    question: "Can I pay yearly?",
    answer: `Yes, for ${paidPlanNames("and")}. You pay for the whole year on the day you buy, and ${inWords(FREE_YEAR_MONTHS)} months are free. ${PAID_PLANS.map((plan) => `${planName(plan)} is ${yearPrice(plan)} instead of ${twelveMonths(plan)}`).join(", and ")}. You can choose yearly here or in Settings.`,
  },
};

/** The Terms, under "Paying and renewing". */
export const TERMS_OFFER = [
  `If your first paid plan is monthly, it starts with ${TRIAL_DAYS} days free, once per account. You add a card at the start, and Stripe charges the plan’s price when the ${TRIAL_DAYS} days end unless you cancel before then.`,
  `A yearly plan has no free ${TRIAL_DAYS} days. Its price already leaves out ${inWords(FREE_YEAR_MONTHS)} months, and Stripe charges the whole year on the day you subscribe.`,
];
