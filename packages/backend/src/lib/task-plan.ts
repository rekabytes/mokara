import { sizeOf, suggestedDue as dueAfter, type TaskSize } from "@mokara/shared/task-sizes";

export const isTaskSize = (value: number | null | undefined): value is TaskSize =>
  sizeOf(value) !== null;

/** Dates are calendar days stored as UTC midnight, like every due date. */
export const suggestedDue = (size: TaskSize, start: Date): Date =>
  new Date(dueAfter(size, start.toISOString()));
