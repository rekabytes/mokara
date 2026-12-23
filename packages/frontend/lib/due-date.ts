import type { Task } from "@/lib/api";

/** A due date is a calendar day. Read the date part only: the API returns it
 * as UTC midnight, which is the previous evening west of Greenwich. */
export function dueDay(iso: string): Date {
  const [year, month, day] = iso.slice(0, 10).split("-").map(Number);
  return new Date(year, month - 1, day);
}

function daysFromToday(iso: string): number {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.round((dueDay(iso).getTime() - today.getTime()) / 86_400_000);
}

export function isToday(iso: string): boolean {
  return daysFromToday(iso) === 0;
}

export function isThisWeek(iso: string): boolean {
  const start = -new Date().getDay();
  const days = daysFromToday(iso);
  return days >= start && days < start + 7;
}

/** How a due date reads on the board: near days by name, missed ones by how
 * late they are. A finished or canceled task is never late. */
export function dueText(iso: string, closed: boolean): { text: string; late: boolean } {
  const days = daysFromToday(iso);
  if (closed) return { text: formatDate(iso), late: false };
  if (days < 0) return { text: `${-days} day${days === -1 ? "" : "s"} late`, late: true };
  if (days === 0) return { text: "Today", late: false };
  if (days === 1) return { text: "Tomorrow", late: false };
  return { text: formatDate(iso), late: false };
}

export function isClosed(task: Pick<Task, "status">): boolean {
  return task.status === "done" || task.status === "canceled";
}

export function formatDate(iso: string): string {
  return dueDay(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}
