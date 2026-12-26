import { longDate, planProblem, todayIso } from "@/lib/task-plan";
import { sizeOf } from "@mokara/shared/task-sizes";

/** One line under the size: the dates it leads to, or what is wrong with them. */
export function PlanNote({
  size,
  start,
  due,
  own,
  onUse,
}: {
  size: number | null;
  start: string | null;
  due: string | null;
  /** Someone picked the due date themselves. */
  own: boolean;
  onUse: (due: string) => void;
}) {
  const problem = planProblem({ size, start: start ?? todayIso(), due });
  if (problem) return <PlanProblem {...problem} onUse={onUse} />;
  const entry = sizeOf(size);
  if (!entry) return "Pick one and Mokara suggests the due date.";
  const work = entry.label.toLowerCase();
  if (!due) return `${entry.label} of work, with no due date.`;
  return (
    <>
      Starts <b>{start && start !== todayIso() ? longDate(start) : "today"}</b>, due{" "}
      <b>{longDate(due)}</b>.{" "}
      {own ? `That is enough time for ${work} of work.` : "Weekends are skipped."}
    </>
  );
}

export function PlanProblem({
  text,
  due,
  onUse,
}: {
  text: string;
  due: string | null;
  onUse: (due: string) => void;
}) {
  return (
    <>
      <span className="size-warning">{text}</span>
      {due && (
        <>
          {" "}
          <button type="button" className="task-link" onClick={() => onUse(due)}>
            Use {longDate(due)}
          </button>
        </>
      )}
    </>
  );
}
