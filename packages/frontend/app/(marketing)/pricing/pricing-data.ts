// What the pricing page says. The plans, prices and limits come from
// @mokara/shared/plans and lib/plan-facts.ts, the same ones the server enforces and
// the Plan tab shows, so a new plan or a new number needs no change here. Only the
// ringgit estimate and the words are kept in this file.
//
// The page doesn't ask the API: visitors have no account, and it must render from
// the HTML with no spinner.

import type { SiteQuestion } from "@/components/site/SiteSections";
import { planAdds, planCaps, planFacts, type PlanFact } from "@/lib/plan-facts";
import { bytesText, inWords } from "@mokara/shared/format";
import { COUNTS, FILES } from "@mokara/shared/limits";
import {
  FREE_PLAN,
  FREE_YEAR_MONTHS,
  paidPlanNames,
  planInfo,
  planName,
  PLANS,
  TRIAL_DAYS,
  YEAR_COSTS_MONTHS,
  type PlanId,
} from "@mokara/shared/plans";

// Display-only estimate, manually maintained; never used by Stripe checkout.
// BNM USD/MYR display, 14 October 2026: https://www.bnm.gov.my/exchange-rates
export const MYR_ESTIMATE = { rate: 4.082, asOf: "14 October 2026" };

export function estimatedMyr(monthlyUsd: number): string {
  if (monthlyUsd === 0) return "RM 0";
  return `RM ${new Intl.NumberFormat("en-MY", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(monthlyUsd * MYR_ESTIMATE.rate)}`;
}

const PLAN_FACTS = PLANS.map(({ id }) => planFacts(id, planCaps(id)));

export type PlanCard = {
  id: PlanId;
  capacity: PlanFact[];
  /** Header for the list below: what this plan adds to the one before it. */
  addsLabel: string;
  adds: string[];
};

/** A card for every open plan. */
export const PLAN_CARDS: PlanCard[] = PLANS.flatMap(({ id, open }, index) => {
  if (!open) return [];
  const before = PLANS[index - 1];
  return {
    id,
    capacity: [...PLAN_FACTS[index].slice(0, 4), ["Website testing (UAT)", "No run limit"]],
    addsLabel: before ? `Everything in ${before.name}, plus` : "The whole workspace",
    adds: before
      ? planAdds(id, before.id)
      : [
          "Tasks, steps, comments and files",
          "Projects, progress and reminders",
          "Your own AI agent, connected",
          "A screenshot for every website test step",
        ],
  };
});

const same = (value: string | boolean) => PLANS.map(() => value);

/** One value per plan, in the order of the plans. `true` is a tick. */
export const COMPARISON: { title?: string; rows: [string, (string | boolean)[]][] }[] = [
  {
    rows: [
      ...PLAN_FACTS[0].map(([label], row): [string, (string | boolean)[]] => [
        label,
        PLAN_FACTS.map((facts) => facts[row][1]),
      ]),
      ["Tasks, projects and AI agents", same(true)],
    ],
  },
  {
    title: "Website testing (UAT)",
    rows: [
      ["Websites and tests", same("No limit")],
      ["Test runs", same("No limit")],
      ["Steps in one test", same(`Up to ${COUNTS.testSteps}`)],
      ["Screenshot size", same(`Up to ${bytesText(FILES.screenshotBytes)}`)],
      [
        "Room for screenshots",
        PLANS.map(({ limits }) => `In your ${bytesText(limits.storageBytes)}`),
      ],
    ],
  },
];

const starter = planInfo("starter").limits;
const firstWithForms = PLANS.find(({ limits }) => limits.supportSites > 0) ?? FREE_PLAN;
const paidOr = paidPlanNames("or");

export const PRICING_QUESTIONS: SiteQuestion[] = [
  {
    question: "How are people counted?",
    answer: `On paid plans, each person counts once across every workspace you own, and you’re one of them. On ${planName("starter")}, the same ${inWords(starter.members)} people can be in all ${inWords(starter.teams)} team workspaces. On ${FREE_PLAN.name}, the limit is ${inWords(FREE_PLAN.limits.members)} people in each workspace.`,
  },
  {
    question: "What happens when I hit a limit?",
    answer:
      "Nothing is deleted. Uploads stop and nobody new can join until you’re back under the limit. Files you already stored can still be downloaded, and everyone who’s already in stays in.",
  },
  {
    question: "What happens if I move to a smaller plan?",
    answer:
      "Nothing is deleted. Your files can still be downloaded, and everyone who’s already in stays in. If you have more active GitHub repositories or support websites than the new plan includes, the extra ones are paused. You can choose which ones to keep, up to the new plan’s limit. Free doesn’t include support websites, so they’re all paused there. Paused ones come back when you upgrade to a plan with room for them.",
  },
  {
    question: "Is storage shared across my workspaces?",
    answer:
      "Yes. You get one pool for your personal workspace and every team workspace you own. Files your team uploads count toward the owner’s storage.",
  },
  {
    question: "Does website testing cost extra?",
    answer:
      "No. It’s on every plan, with no limit on websites, tests or runs. Your agent runs the tests in its own browser, and the screenshots count toward your storage. When storage is full, new screenshots can’t be saved until you free some space or upgrade.",
  },
  {
    question: "How does the free month work?",
    answer: `Choose ${paidOr} and add a card. You pay nothing for ${TRIAL_DAYS} days, then Stripe charges the plan’s price. If you cancel before the ${TRIAL_DAYS} days are over, you pay nothing and your account moves to Free. Each account gets one free month.`,
  },
  {
    question: "Can I cancel whenever I want?",
    answer:
      "Yes. You can cancel, change your card and download invoices in Stripe’s customer portal. You don’t need to email us.",
  },
  {
    question: "How do I upgrade?",
    answer: `Open Settings, then Plan. Choose ${paidOr} and add your card on Stripe’s page. The plan starts right away.`,
  },
  {
    question: "How can I pay, and why in dollars?",
    answer: `By card or Link. Prices are set in US dollars for everyone. Ringgit amounts are estimates from ${MYR_ESTIMATE.asOf}, and your bank’s rate and fees may differ.`,
  },
  {
    question: "Can I receive support tickets from my website?",
    answer: `Yes, from ${firstWithForms.name} up. You add a form to your site and requests arrive in Mokara. The monthly allowance is shared by every workspace you own and resets in UTC. Each ticket can carry up to ${inWords(COUNTS.ticketFiles)} images or PDFs of ${bytesText(FILES.ticketFileBytes)} each. At the limit, existing tickets stay and you can still reply.`,
  },
  {
    question: "I already have an account. Do the people limits change?",
    answer:
      "Not by themselves. Existing accounts keep their per-workspace limits, including through renewals. You move to the shared limit when you buy a new subscription or switch to another paid plan, and nobody is removed if you’re over it.",
  },
  {
    question: "Can I pay yearly?",
    answer: `Yes, for ${paidPlanNames("and")}. A year costs the same as ${inWords(YEAR_COSTS_MONTHS)} months, so ${inWords(FREE_YEAR_MONTHS)} months are free. You can choose yearly here or in Settings.`,
  },
];
