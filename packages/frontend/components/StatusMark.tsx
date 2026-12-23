import type { TaskStatus } from "@/lib/api";
import { cn } from "@/lib/cn";

/** The status circle: ring for todo, half pie while in progress, filled with a
 * tick when done, crossed when canceled, a clock while someone else has to act. `pop` draws the tick in. */
export function StatusMark({
  status,
  pop = false,
}: {
  status: TaskStatus | "waiting";
  pop?: boolean;
}) {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      aria-hidden="true"
      className={cn("status-mark", pop && "is-popping")}
      data-status={status}
    >
      <circle className="ring" cx="10" cy="10" r="8.1" />
      <path className="half" d="M10 5.2a4.8 4.8 0 0 1 0 9.6z" />
      <circle className="fill" cx="10" cy="10" r="9" />
      <path className="hands" d="M10 5.8V10l2.8 1.7" />
      <path className="cross" d="m7.2 7.2 5.6 5.6m0-5.6-5.6 5.6" />
      <path className="tick" d="m6.3 10.3 2.6 2.6 4.9-5.4" />
    </svg>
  );
}
