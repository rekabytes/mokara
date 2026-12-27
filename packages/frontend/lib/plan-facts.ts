// What a plan includes, in words. The pricing cards, the comparison table, the
// Plan tab, the sign-up page and the guides all get their rows here, so the same
// plan always reads the same. The numbers are in @mokara/shared/plans.
import { bytesText, countText } from "@mokara/shared/format";
import { FREE_PLAN, planInfo, type PlanId } from "@mokara/shared/plans";
import type { PlanCaps } from "./api-types";

/** Under the first button on the home and product pages. */
export const FREE_NOTE = `Free for up to ${FREE_PLAN.limits.members} people per team. No credit card.`;

/** `true` is included, `false` is not. */
export type PlanFact = [label: string, value: string | boolean];

/** A plan's own limits, in the shape the server sends them. */
export function planCaps(plan: PlanId): PlanCaps {
  const { limits } = planInfo(plan);
  return {
    members: limits.members,
    teams: limits.teams,
    storage_bytes: limits.storageBytes,
    file_bytes: limits.maxFileBytes,
    github_repositories: limits.githubRepositories,
    support_sites: limits.supportSites,
    support_tickets: limits.supportTickets,
  };
}

// Null means no limit, and a missing one comes from a server too old to say it.
const orNoLimit = (cap: number | null, words: (cap: number) => string) =>
  cap === null ? "No limit" : words(cap);
const optional = (label: string, cap: number | null | undefined): PlanFact[] =>
  cap === undefined ? [] : [[label, cap === 0 ? false : orNoLimit(cap, countText)]];

/** The first four are how much room a plan has, and also head each pricing card. */
export function planFacts(plan: string, caps: PlanCaps): PlanFact[] {
  const { peoplePer, prioritySupport } = planInfo(plan);
  return [
    [
      "People",
      orNoLimit(caps.members, (cap) =>
        peoplePer === "workspace" ? `${cap} per workspace` : `${cap} in total`
      ),
    ],
    [
      "Workspaces",
      orNoLimit(caps.teams, (cap) => `Personal + ${cap} ${cap === 1 ? "team" : "teams"}`),
    ],
    ["Storage", orNoLimit(caps.storage_bytes, bytesText)],
    ["Largest file", orNoLimit(caps.file_bytes, bytesText)],
    ...optional("Active GitHub repositories", caps.github_repositories),
    ...optional("Websites with a support form", caps.support_sites),
    ...optional("New support tickets a month", caps.support_tickets),
    ["Priority support", prioritySupport],
  ];
}

/** What a plan adds to the one before it. */
export function planAdds(plan: PlanId, before: PlanId): string[] {
  const { limits, prioritySupport } = planInfo(plan);
  const { limits: old, prioritySupport: hadPriority } = planInfo(before);
  const room = Number((limits.storageBytes / old.storageBytes).toFixed(1));
  const { githubRepositories: repositories, supportSites: sites, supportTickets: tickets } = limits;
  return [
    room > 1 && `${room} times the room for files and test screenshots`,
    repositories > old.githubRepositories && `Up to ${repositories} active GitHub repositories`,
    sites > old.supportSites &&
      (sites === 1 ? "A support form for 1 website" : `Support forms for ${sites} websites`),
    tickets > old.supportTickets && `${countText(tickets)} new support tickets a month`,
    prioritySupport && !hadPriority && "Priority support",
  ].filter((line) => line !== false);
}
