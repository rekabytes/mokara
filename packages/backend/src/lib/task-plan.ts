import { sizeOf, type TaskSize } from "@mokara/shared/task-sizes";

export const isTaskSize = (value: number | null | undefined): value is TaskSize =>
  sizeOf(value) !== null;

/** Dates are calendar days stored as UTC midnight, like every due date. */
export function suggestedDue(size: TaskSize, start: Date): Date {
  const day = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), start.getUTCDate()));
  for (let left: number = sizeOf(size)?.workdays ?? 0; left > 0;) {
    day.setUTCDate(day.getUTCDate() + 1);
    if (day.getUTCDay() % 6 !== 0) left--;
  }
  return day;
}
