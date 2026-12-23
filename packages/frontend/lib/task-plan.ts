import { dueDay } from "@/lib/due-date";

// A task's size is how much work it is. The suggested due date is that many
// working days after the start. The backend's lib/task-plan.ts does the same sum
// for agents, and a test keeps the two in step.
export const SIZES = [
  { size: 1, short: "Hours", label: "A few hours", workdays: 0 },
  { size: 2, short: "1 day", label: "About a day", workdays: 1 },
  { size: 3, short: "3 days", label: "About 3 days", workdays: 3 },
  { size: 4, short: "1 week", label: "About a week", workdays: 5 },
  { size: 5, short: "2 weeks", label: "About 2 weeks", workdays: 10 },
] as const;

export const sizeOf = (size: number | null | undefined) =>
  SIZES.find((entry) => entry.size === size) ?? null;

export function toIso(day: Date): string {
  const month = String(day.getMonth() + 1).padStart(2, "0");
  return `${day.getFullYear()}-${month}-${String(day.getDate()).padStart(2, "0")}`;
}
export const todayIso = () => toIso(new Date());

const isWorkday = (day: Date) => day.getDay() % 6 !== 0;

function moveWorkdays(iso: string, count: number): string {
  const day = dueDay(iso);
  for (let left = Math.abs(count); left > 0;) {
    day.setDate(day.getDate() + Math.sign(count));
    if (isWorkday(day)) left--;
  }
  return toIso(day);
}

function workdaysBetween(from: string, to: string): number {
  const day = dueDay(from);
  const end = dueDay(to);
  let count = 0;
  while (day < end) {
    day.setDate(day.getDate() + 1);
    if (isWorkday(day)) count++;
  }
  return count;
}

export function suggestedDue(size: number, start: string | null): string {
  return moveWorkdays(start ?? todayIso(), sizeOf(size)?.workdays ?? 0);
}

/** The last day the work can begin and still make its deadline: suggestedDue in reverse. */
export function latestStart(size: number, due: string): string {
  const days = sizeOf(size)?.workdays ?? 0;
  const end = isWorkday(dueDay(due)) ? due.slice(0, 10) : moveWorkdays(due, -1);
  return moveWorkdays(end, -days);
}

/** What is wrong with the dates, and the due date that would fix it. */
export function planProblem({
  size,
  start,
  due,
}: {
  size: number | null;
  /** The day the work starts, today when nothing is planned. */
  start: string;
  due: string | null;
}): { text: string; due: string | null } | null {
  if (!due) return null;
  const entry = sizeOf(size);
  const better = entry ? suggestedDue(entry.size, start) : null;
  if (due.slice(0, 10) < start.slice(0, 10))
    return { text: "The due date is before the start date.", due: better };
  if (!entry) return null;
  const days = workdaysBetween(start, due);
  if (days >= entry.workdays) return null;
  return {
    text: `${days} working day${days === 1 ? "" : "s"} from start to due date, for ${entry.label.toLowerCase()} of work.`,
    due: better,
  };
}

/** "Tue, Jan 5" */
export function longDate(iso: string): string {
  return dueDay(iso).toLocaleDateString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
}
