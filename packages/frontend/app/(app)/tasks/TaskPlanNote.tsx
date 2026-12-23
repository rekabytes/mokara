import type { Task, TaskPatch } from "@/lib/api";
import { toIso, latestStart, longDate, planProblem, todayIso } from "@/lib/task-plan";
import { PlanProblem } from "./PlanNote";

/** Under a task's properties: an agent's reason for the size, or whether work
 * that hasn't started still fits before the deadline. */
export function TaskPlanNote({
  task,
  onUpdate,
}: {
  task: Task;
  onUpdate: (patch: TaskPatch) => void;
}) {
  if (task.size_reason)
    return (
      <div className="size-suggestion">
        <p>
          <b>Your agent suggested this size.</b> {task.size_reason}
        </p>
        <button
          type="button"
          className="app-button is-quiet"
          onClick={() => onUpdate({ size_reason: null })}
        >
          Looks right
        </button>
      </div>
    );
  const today = todayIso();
  const due = task.due_date?.slice(0, 10);
  if (task.status !== "todo" || !due) return null;
  const planned = task.start_date?.slice(0, 10) ?? toIso(new Date(task.created_at));
  // Work can't begin in the past, so what is left counts from today.
  const start = planned > today ? planned : today;
  // Already late: the due date says so in red.
  if (due < today && planned <= today) return null;
  const problem = planProblem({ size: task.size, start, due });
  if (problem)
    return (
      <p className="size-note">
        <PlanProblem {...problem} onUse={(due_date) => onUpdate({ due_date })} />
      </p>
    );
  if (!task.size) return null;
  const last = latestStart(task.size, due);
  return (
    <p className="size-note">
      To finish on time, start by {last <= today ? "today" : longDate(last)}.
    </p>
  );
}
