// The public pricing ladder — advertising copy, not enforcement.
//
// Three places hold a piece of this truth, and they must agree:
//   · docs/development/PRD-11-subscription-plans.md §2 (tier table), §4 (what
//     each tier adds) and §5 (storage quotas) — the owner-approved source for
//     every value below;
//   · packages/backend/src/lib/plans.ts — the ONE table that enforces caps;
//   · the live Stripe prices (lookup keys in plans.ts). The amounts here and in
//     Settings (billing-copy.ts) are labels, not reads.
//
// Deliberately NOT fetched from the API: /settings shows a signed-in user's
// LIVE caps from GET /me/billing, while this page advertises the ladder to
// anonymous visitors and must render from the HTML — no fetch, no spinner,
// shareable. That trade is why this file names its sources instead of deriving.
//
// Ultra has no Stripe price yet, so it is compared in the table with no
// purchase path — never a CTA.

import type { SiteQuestion } from "@/components/site/SiteSections";
import { FREE_CAPACITY } from "@/lib/free-plan";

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

export type Plan = {
  id: "free" | "starter" | "pro" | "ultra";
  name: string;
  monthlyUsd: number;
  /** Largest team the plan holds; the team-size slider picks the first that fits. */
  people: number;
  /** Only open plans get a card and a way to sign up. */
  open: boolean;
};

export const PLANS: Plan[] = [
  { id: "free", name: "Free", monthlyUsd: 0, people: 3, open: true },
  { id: "starter", name: "Starter", monthlyUsd: 4, people: 8, open: true },
  { id: "pro", name: "Pro", monthlyUsd: 15, people: 25, open: true },
  { id: "ultra", name: "Ultra", monthlyUsd: 29, people: 50, open: false },
];

export type PlanCard = {
  id: Plan["id"];
  tagline: string;
  capacity: { label: string; value: string }[];
  /** Header for the list below: what this plan adds to the one before it. */
  addsLabel: string;
  adds: string[];
};

export const PLAN_CARDS: PlanCard[] = [
  {
    id: "free",
    tagline: "A real workspace for up to three people.",
    capacity: [
      ...FREE_CAPACITY,
      { label: "Largest file", value: "25 MB" },
      { label: "Website testing (UAT)", value: "No run limit" },
    ],
    addsLabel: "The whole workspace",
    adds: [
      "Tasks, steps, comments and files",
      "Projects, progress and reminders",
      "Your own AI agent, connected",
      "A screenshot for every website test step",
    ],
  },
  {
    id: "starter",
    tagline: "For small teams that need more room.",
    capacity: [
      { label: "People", value: "8, including you" },
      { label: "Workspaces", value: "Personal + 3 teams" },
      { label: "Storage", value: "10 GB" },
      { label: "Largest file", value: "100 MB" },
      { label: "Website testing (UAT)", value: "No run limit" },
    ],
    addsLabel: "Everything in Free, plus",
    adds: [
      "10 times the room for files and test screenshots",
      "A support form for 1 website",
      "100 new support tickets a month",
      "Priority support",
    ],
  },
  {
    id: "pro",
    tagline: "For bigger teams with more projects running.",
    capacity: [
      { label: "People", value: "25, including you" },
      { label: "Workspaces", value: "Personal + 10 teams" },
      { label: "Storage", value: "50 GB" },
      { label: "Largest file", value: "250 MB" },
      { label: "Website testing (UAT)", value: "No run limit" },
    ],
    addsLabel: "Everything in Starter, plus",
    adds: [
      "5 times the room for files and test screenshots",
      "Up to 10 active GitHub repositories",
      "Support forms for 3 websites",
      "500 new support tickets a month",
    ],
  },
];

type Cells<T> = [T, T, T, T];
const same = (value: string): Cells<string> => [value, value, value, value];

/** One value per plan, in PLANS order. `true` is a tick, `false` is "Not included". */
export const COMPARISON: { title?: string; rows: [string, Cells<string | boolean>][] }[] = [
  {
    rows: [
      ["People", ["3 per workspace", "8 in total", "25 in total", "50 in total"]],
      ["Workspaces", ["Personal + 1", "Personal + 3", "Personal + 10", "Personal + 20"]],
      ["Storage", ["1 GB", "10 GB", "50 GB", "200 GB"]],
      ["Largest file", ["25 MB", "100 MB", "250 MB", "1 GB"]],
      ["Websites with a support form", [false, "1", "3", "10"]],
      ["New support tickets a month", [false, "100", "500", "2,000"]],
      ["Tasks, projects and AI agents", [true, true, true, true]],
    ],
  },
  {
    // packages/backend/src/lib/uat.ts holds the step and screenshot limits.
    title: "Website testing (UAT)",
    rows: [
      ["Websites and tests", same("No limit")],
      ["Test runs", same("No limit")],
      ["Steps in one test", same("Up to 50")],
      ["Screenshot size", same("Up to 3 MB")],
      [
        "Room for screenshots",
        ["In your 1 GB", "In your 10 GB", "In your 50 GB", "In your 200 GB"],
      ],
    ],
  },
];

export const PRICING_QUESTIONS: SiteQuestion[] = [
  {
    question: "How are people counted?",
    answer:
      "On paid plans, each person counts once across every workspace you own, and you’re one of them. On Starter, the same eight people can be in all three team workspaces. On Free, the limit is three people in each workspace.",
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
    answer:
      "Choose Starter or Pro and add a card. You pay nothing for 30 days, then Stripe charges the plan’s price. If you cancel before the 30 days are over, you pay nothing and your account moves to Free. Each account gets one free month.",
  },
  {
    question: "Can I cancel whenever I want?",
    answer:
      "Yes. You can cancel, change your card and download invoices in Stripe’s customer portal. You don’t need to email us.",
  },
  {
    question: "How do I upgrade?",
    answer:
      "Open Settings, then Plan. Choose Starter or Pro and add your card on Stripe’s page. The plan starts right away.",
  },
  {
    question: "How can I pay, and why in dollars?",
    answer: `By card or Link. Prices are set in US dollars for everyone. Ringgit amounts are estimates from ${MYR_ESTIMATE.asOf}, and your bank’s rate and fees may differ.`,
  },
  {
    question: "Can I receive support tickets from my website?",
    answer:
      "Yes, from Starter up. You add a form to your site and requests arrive in Mokara. The monthly allowance is shared by every workspace you own and resets in UTC. Each ticket can carry up to three images or PDFs of 3 MB each. At the limit, existing tickets stay and you can still reply.",
  },
  {
    question: "I already have an account. Do the people limits change?",
    answer:
      "Not by themselves. Existing accounts keep their per-workspace limits, including through renewals. You move to the shared limit when you buy a new subscription or switch to another paid plan, and nobody is removed if you’re over it.",
  },
  {
    question: "Can I pay yearly?",
    answer:
      "Yes, for Starter and Pro. A year costs the same as ten months, so two months are free. You can choose yearly here or in Settings.",
  },
];
