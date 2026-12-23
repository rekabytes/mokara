import type { TaskPriority } from "@/lib/api";

/** Three bars, filled from the left: one for low, all for high. */
export function PriorityBars({ priority }: { priority: TaskPriority }) {
  return (
    <span className="priority-bars" data-priority={priority} aria-hidden="true">
      <i />
      <i />
      <i />
    </span>
  );
}
