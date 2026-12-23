import type { KpiGoal } from "@/lib/kpi-goals";
import { calendarDay, count, dateOf, dayName } from "./days";

/** KPI periods run on UTC days, like the server that checks them. */
export const kpiToday = () => new Date().toISOString().slice(0, 10);

export function timeLeft(goal: KpiGoal, today: string) {
  const now = calendarDay(today);
  const end = calendarDay(goal.end_date);
  if (today < goal.start_date) return `Starts ${dayName(calendarDay(goal.start_date), now)}`;
  if (end < now) return `Ended ${dayName(end, now)}`;
  return end === now ? "Last day" : `${count(end - now, "day")} left`;
}

export const reached = (goal: KpiGoal) => goal.progress === 100;

/** "Dec 1 to Dec 31" */
export function periodText(goal: Pick<KpiGoal, "start_date" | "end_date">, today: string) {
  const now = calendarDay(today);
  return `${dayName(calendarDay(goal.start_date), now)} to ${dayName(calendarDay(goal.end_date), now)}`;
}

/** What to call a period: its month when it is exactly one, else its dates. */
export function periodName(period: Pick<KpiGoal, "start_date" | "end_date">, today: string) {
  const from = dateOf(calendarDay(period.start_date));
  const after = dateOf(calendarDay(period.end_date) + 1);
  const month =
    from.getUTCDate() === 1 &&
    after.getUTCDate() === 1 &&
    (after.getUTCFullYear() - from.getUTCFullYear()) * 12 +
      after.getUTCMonth() -
      from.getUTCMonth() ===
      1;
  return month
    ? new Intl.DateTimeFormat("en", { month: "long", timeZone: "UTC" }).format(from)
    : periodText(period, today);
}

/** A period over two months long is followed by another quarter. */
export const cadence = (goal: KpiGoal): 1 | 3 =>
  calendarDay(goal.end_date) - calendarDay(goal.start_date) > 62 ? 3 : 1;

/** The ones to look at now, then finished periods and archived ones. */
export function kpiGroups(goals: KpiGoal[], today: string) {
  const old = (goal: KpiGoal) => goal.next_goal_id !== null && goal.end_date < today;
  const current = goals.filter((goal) => !goal.archived && !old(goal));
  const upcoming = (goal: KpiGoal) => goal.start_date > today;
  return {
    current: [...current.filter((goal) => !upcoming(goal)), ...current.filter(upcoming)],
    earlier: goals.filter((goal) => !goal.archived && old(goal)),
    archived: goals.filter((goal) => goal.archived),
  };
}

/** A typed amount as the API wants it, or null when it isn't a number. */
export function amount(text: string) {
  const value = text.replace(/[,\s]/g, "");
  return /^-?\d+(\.\d{1,4})?$/.test(value) ? value : null;
}
