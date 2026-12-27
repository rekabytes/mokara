import { TASK_STATUS_LABELS } from "@mokara/shared/options";
import { count } from "@mokara/shared/format";
import type { ProgressTask } from "@/lib/api";
import { calendarDay, dayName, localDay } from "./days";

export type BarKind = "planned" | "active" | "done" | "late";
/** `to` is the first day after the bar. */
export type Bar = { kind: BarKind; from: number; to: number };

export type Lane = {
  created: number;
  /** The day the plan starts: its start date, or the day it was created. */
  planned: number;
  started: number | null;
  due: number;
  finished: number | null;
  /** Deadlines it had before. */
  moved: number[];
  /** Days past the deadline while unfinished. */
  late: number;
  bars: Bar[];
};

export function lane(task: ProgressTask, today: number): Lane {
  const created = localDay(task.created_at);
  const due = calendarDay(task.due_date);
  // The status wins: a reopened task may still carry its old finish.
  const finished = task.status === "done" && task.completed_at ? localDay(task.completed_at) : null;
  const started = task.started_at ? localDay(task.started_at) : null;
  // Marked done without ever being started: the work shows on the finish day.
  const begun = started ?? finished;
  // A deadline set before that day leaves a plan of one day.
  const planned = Math.min(task.start_date ? calendarDay(task.start_date) : created, due);
  const bars: Bar[] = [];
  const bar = (kind: BarKind, from: number, to: number) => {
    if (to > from) bars.push({ kind, from, to });
  };
  // First, so the work is drawn over the plan and what shows is the difference.
  bar("planned", planned, Math.min(finished ?? due, due) + 1);
  if (finished !== null) {
    bar("done", begun ?? finished, Math.min(finished, due) + 1);
    bar("late", Math.max(due + 1, begun ?? finished), finished + 1);
  } else {
    if (begun !== null) bar("active", begun, Math.min(today, due) + 1);
    bar("late", Math.max(due + 1, begun ?? due + 1), today + 1);
  }
  return {
    created,
    planned,
    started,
    due,
    finished,
    moved: task.due_changes.flatMap((change) =>
      change.from_due && calendarDay(change.from_due) !== due ? [calendarDay(change.from_due)] : []
    ),
    late: finished === null ? Math.max(0, today - due) : 0,
    bars,
  };
}

export const GROUPS = [
  { id: "late", label: "Late" },
  { id: "active", label: TASK_STATUS_LABELS.in_progress },
  { id: "todo", label: TASK_STATUS_LABELS.todo },
  { id: "done", label: TASK_STATUS_LABELS.done },
] as const;
export type GroupId = (typeof GROUPS)[number]["id"];

export function groupOf(task: ProgressTask, today: number): GroupId {
  if (task.status === "done") return "done";
  if (calendarDay(task.due_date) < today) return "late";
  return task.status === "in_progress" ? "active" : "todo";
}

/** Nearest deadline first, and the newest finish first. */
export function groupTasks(tasks: ProgressTask[], today: number) {
  return GROUPS.map((group) => ({
    ...group,
    tasks: tasks
      .filter((task) => groupOf(task, today) === group.id)
      .sort((a, b) =>
        group.id === "done"
          ? (b.completed_at ?? "").localeCompare(a.completed_at ?? "")
          : calendarDay(a.due_date) - calendarDay(b.due_date)
      ),
  })).filter((group) => group.tasks.length > 0);
}

const REACH = 365;

/** First and last day on the axis: everything there is, up to a year each way. */
export function axis(lanes: Lane[], today: number) {
  const first = Math.min(
    today - 30,
    ...lanes.map((item) => Math.min(item.planned, item.started ?? item.planned) - 2)
  );
  const last = Math.max(today + 30, ...lanes.map((item) => (item.finished ?? item.due) + 7));
  return { first: Math.max(first, today - REACH), last: Math.min(last, today + REACH) };
}

export function dueText(due: number, today: number) {
  const days = due - today;
  if (days < 0) return `${count(-days, "day")} late`;
  if (days === 0) return "Due today";
  if (days === 1) return "Due tomorrow";
  return `Due ${dayName(due, today)}`;
}

/** The one sentence about how a task stands against its deadline. */
export function verdict({ due, finished, started, late }: Lane, today: number) {
  if (finished !== null) {
    const days = due - finished;
    if (days === 0) return { text: "Finished on the deadline.", bad: false };
    return days > 0
      ? { text: `Finished ${count(days, "day")} early.`, bad: false }
      : { text: `Finished ${count(-days, "day")} late.`, bad: false };
  }
  if (late)
    return {
      text: `${count(late, "day")} past the deadline${started === null ? ", and nobody has started" : ""}.`,
      bad: true,
    };
  if (due === today) return { text: "The deadline is today.", bad: false };
  return { text: `${count(due - today, "day")} until the deadline.`, bad: false };
}

export type TaskEvent = {
  day: number;
  title: string;
  note?: string;
  mark?: "started" | "finished";
};

function startNote(days: number, hasStart: boolean) {
  if (days > 0)
    return `${count(days, "day")} after ${hasStart ? "the planned start" : "it was created"}`;
  if (!hasStart) return undefined;
  return days === 0 ? "On the planned day" : `${count(-days, "day")} before the planned start`;
}

export function story(task: ProgressTask, item: Lane): TaskEvent[] {
  const events: TaskEvent[] = [{ day: item.created, title: "Created" }];
  if (item.started !== null)
    events.push({
      day: item.started,
      title: "Started",
      note: startNote(item.started - item.planned, task.start_date !== null),
      mark: "started",
    });
  for (const change of task.due_changes) {
    const from = change.from_due && dayName(calendarDay(change.from_due));
    const to = change.to_due && dayName(calendarDay(change.to_due));
    // The deadline a task was created with isn't a change.
    if (!from && localDay(change.changed_at) === item.created) continue;
    events.push({
      day: localDay(change.changed_at),
      title: from && to ? "Deadline moved" : to ? "Deadline set" : "Deadline removed",
      note: from && to ? `From ${from} to ${to}` : (to ?? undefined),
    });
  }
  if (item.finished !== null)
    events.push({ day: item.finished, title: "Finished", mark: "finished" });
  return events.sort((a, b) => a.day - b.day);
}
