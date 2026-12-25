import type { GitHubRepository } from "@/lib/api-types";

export function repositoryStatus(repository: GitHubRepository) {
  return !repository.available ? "unavailable" : repository.enabled ? "active" : "inactive";
}

export const isActive = (repository: GitHubRepository) => repositoryStatus(repository) === "active";

/** Null means there is no limit. */
export const atLimit = (on: number, limit: number | null) => limit !== null && on >= limit;

export function limitNote(on: number, limit: number | null, paused = 0) {
  if (limit === null) return "Switch on the ones you use with Mokara.";
  if (paused > 0)
    return atLimit(on, limit)
      ? `Your plan includes ${limit}, so ${paused} ${paused === 1 ? "is" : "are"} paused. Switch one off to use another.`
      : `Your plan includes ${limit}. You can switch on ${limit - on} more.`;
  return atLimit(on, limit)
    ? `You can use ${limit} at a time. Switch one off to use another.`
    : `Switch on the ones you use with Mokara, up to ${limit}.`;
}

/** The ones in use first, then by name, and the ones out of reach last. `first`
 * holds the ids that were on when the list loaded, so a row doesn't jump away
 * from under the switch. */
export function listRepositories(
  repositories: GitHubRepository[],
  first: ReadonlySet<string>,
  search: string
) {
  const query = search.trim().toLocaleLowerCase();
  return repositories
    .filter((repository) => repository.full_name.toLocaleLowerCase().includes(query))
    .sort(
      (a, b) =>
        Number(b.available) - Number(a.available) ||
        Number(first.has(b.id)) - Number(first.has(a.id)) ||
        a.full_name.localeCompare(b.full_name)
    );
}

/** What to save when one switch is pressed. A repository we can't reach any
 * more is left out, or it would keep taking one of the places. */
export function switchedIds(repositories: GitHubRepository[], id: string) {
  const on = repositories.filter(isActive).map((repository) => repository.id);
  return on.includes(id) ? on.filter((other) => other !== id) : [...on, id];
}
