import type { Analytics, AnalyticsTotals, ProgressTask } from "@/lib/api";
import { calendarDay, localDay } from "./days";

export const PERIODS = [14, 30, 90] as const;
export type Period = (typeof PERIODS)[number];

/** Totals up to each day come from the API, so a day's own number is the step
 * from the day before. One extra day gives the oldest bar its step. */
export const DAYS_READ = 91;

export type Bucket = { from: number; to: number; created: number; finished: number };

/** What happened on each day the API could answer for. */
export function dailyCounts({ range, series }: Analytics) {
  const days = new Map<number, { created: number; finished: number }>();
  series.forEach((row, index) => {
    const before = series[index - 1];
    // A full answer starts mid-history: its first day has nothing to compare with.
    if (!before && series.length >= range) return;
    days.set(calendarDay(row.date), {
      created: row.created - (before?.created ?? 0),
      finished: row.completed - (before?.completed ?? 0),
    });
  });
  return days;
}

/** One bar a day, or one a week over the longest period. */
export function buckets(data: Analytics, period: Period): Bucket[] {
  const daily = dailyCounts(data);
  const last = lastDay(data);
  const size = period === 90 ? 7 : 1;
  const bars: Bucket[] = [];
  for (let to = last; to > last - period; to -= size) {
    const from = Math.max(to - size + 1, last - period + 1);
    bars.unshift({ from, to, ...total(daily, from, to) });
  }
  return bars;
}

export function lastDay(data: Analytics) {
  const row = data.series.at(-1);
  return row ? calendarDay(row.date) : localDay(Date.now());
}

function total(daily: ReturnType<typeof dailyCounts>, from: number, to: number) {
  let created = 0,
    finished = 0;
  for (let day = from; day <= to; day++) {
    created += daily.get(day)?.created ?? 0;
    finished += daily.get(day)?.finished ?? 0;
  }
  return { created, finished };
}

/** The period's own totals, and how it compares with the same length before it.
 * No comparison when that stretch is out of reach or the workspace is newer. */
export function periodTotals(data: Analytics, period: Period) {
  const daily = dailyCounts(data);
  const last = lastDay(data);
  const start = last - period + 1;
  const first = Math.min(...daily.keys());
  const comparable = period * 2 < DAYS_READ && first < start;
  const now = total(daily, start, last);
  const before = comparable ? total(daily, start - period, start - 1).finished : null;
  return { ...now, change: before === null ? null : now.finished - before };
}

export function changeText(change: number | null, period: Period) {
  if (change === null) return `In the last ${period} days`;
  if (change === 0) return `Same as the ${period} days before`;
  return `${Math.abs(change)} ${change > 0 ? "more" : "fewer"} than the ${period} days before`;
}

/** Deadlines met and the middle finishing time, over tasks that have a due date. */
export function finishFacts(tasks: ProgressTask[], period: Period, today: number) {
  const done = tasks.flatMap((task) => {
    if (task.status !== "done" || !task.completed_at) return [];
    const finished = localDay(task.completed_at);
    if (finished <= today - period || finished > today) return [];
    return [
      {
        met: finished <= calendarDay(task.due_date),
        took: Math.max(0, finished - localDay(task.started_at ?? task.completed_at)),
        started: task.started_at !== null,
      },
    ];
  });
  const took = done
    .filter((task) => task.started)
    .map((task) => task.took)
    .sort((a, b) => a - b);
  return {
    finished: done.length,
    met: done.filter((task) => task.met).length,
    usual: took[Math.floor((took.length - 1) / 2)] ?? null,
  };
}

/** Unfinished work that is late or due within a week, most urgent first. */
export function needsAttention(tasks: ProgressTask[], today: number) {
  return tasks
    .filter((task) => task.status !== "done" && calendarDay(task.due_date) <= today + 7)
    .sort((a, b) => calendarDay(a.due_date) - calendarDay(b.due_date));
}

export const counted = (totals: AnalyticsTotals) =>
  totals.open + totals.in_progress + totals.completed;

/** No task was ever made here. */
export const isEmpty = ({ totals, series }: Analytics) =>
  counted(totals) + totals.canceled === 0 && !series.at(-1)?.created;
