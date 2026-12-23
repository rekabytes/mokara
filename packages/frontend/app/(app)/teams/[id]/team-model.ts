import type { Project, Task, TeamDetail } from "@/lib/api";
import { dueText, isClosed } from "@/lib/due-date";

export type Member = TeamDetail["members"][number];

export const COLORS = [
  { name: "Indigo", value: "#6366f1" },
  { name: "Blue", value: "#0ea5e9" },
  { name: "Green", value: "#15803d" },
  { name: "Red", value: "#ef4444" },
  { name: "Brown", value: "#a16207" },
  { name: "Pink", value: "#ec4899" },
  { name: "Purple", value: "#8b5cf6" },
  { name: "Gray", value: "#64748b" },
] as const;

export function count(value: number, one: string, many = `${one}s`) {
  return `${value} ${value === 1 ? one : many}`;
}

export function personName(member: Pick<Member, "display_name" | "username">) {
  return member.display_name?.trim() || member.username;
}

/** "Mar 4", with the year once it isn't this one. */
export function shortDay(iso: string, now: number) {
  const date = new Date(iso);
  return date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: date.getFullYear() === new Date(now).getFullYear() ? undefined : "numeric",
  });
}

export function fullDay(iso: string) {
  return new Date(iso).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

/** Unfinished tasks, soonest first. The ones without a date come last. */
export function openTasks(tasks: Task[]) {
  return tasks
    .filter((task) => !isClosed(task))
    .sort((a, b) => (a.due_date ?? "9999").localeCompare(b.due_date ?? "9999"));
}

export function lateCount(tasks: Task[]) {
  return tasks.filter((task) => task.due_date && dueText(task.due_date, isClosed(task)).late)
    .length;
}

export function percentDone(project: Pick<Project, "task_count" | "task_done_count">) {
  return project.task_count ? Math.round((project.task_done_count / project.task_count) * 100) : 0;
}

export type ProjectGroup = { id: string; label: string; projects: Project[] };

/** The team's projects, then yours, then everyone else's by person. */
export function projectGroups(
  projects: Project[],
  { userId, solo, members }: { userId: string; solo: boolean; members: Member[] }
): ProjectGroup[] {
  const live = projects.filter((project) => !project.archived);
  if (solo) return live.length ? [{ id: "all", label: "Projects", projects: live }] : [];
  const groups = [
    { id: "team", label: "Team", projects: live.filter((project) => project.scope === "team") },
  ];
  const personal = live.filter((project) => project.scope === "personal");
  const owners = [...new Set(personal.map((project) => project.owner_id))].sort(
    (a, b) => Number(b === userId) - Number(a === userId)
  );
  for (const owner of owners) {
    const theirs = personal.filter((project) => project.owner_id === owner);
    groups.push({
      id: owner,
      label: owner === userId ? "Yours" : `${ownerName(theirs[0], members)}’s`,
      projects: theirs,
    });
  }
  return groups.filter((group) => group.projects.length > 0);
}

/** Who made it. Someone who left the team keeps their username. */
export function ownerName(
  project: Pick<Project, "owner_id" | "owner_username">,
  members: Member[]
) {
  const member = members.find((row) => row.user_id === project.owner_id);
  return member ? personName(member) : project.owner_username;
}

/** The person who made a project, or the team's owner, can change it. */
export function canManageProject(
  project: Pick<Project, "owner_id">,
  userId: string,
  role: TeamDetail["role"]
) {
  return role === "owner" || project.owner_id === userId;
}

export type Places = { used: number; limit: number | null; shared: boolean; full: boolean };

/** How many people fit. Paid plans count people once across everything the
 * owner owns; other plans count each team by itself. */
export function places(detail: TeamDetail): Places {
  const shared = detail.people?.scope === "account";
  const used = shared ? (detail.people?.used ?? detail.members.length) : detail.members.length;
  const limit = shared ? (detail.people?.limit ?? null) : detail.team.member_limit;
  return { used, limit, shared, full: limit !== null && used >= limit };
}
