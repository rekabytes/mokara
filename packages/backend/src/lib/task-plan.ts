// A task's size is how much work it is, from 1 to 5. The due date follows from
// it: this many working days after the start. Keep in step with the web app's
// lib/task-plan.ts; a frontend test compares the two.
export const SIZE_WORKDAYS = { 1: 0, 2: 1, 3: 3, 4: 5, 5: 10 } as const;
export type TaskSize = keyof typeof SIZE_WORKDAYS;

export const SIZE_MEANING = "1 = a few hours, 2 = 1 day, 3 = 3 days, 4 = 1 week, 5 = 2 weeks";

export function isTaskSize(value: number | null | undefined): value is TaskSize {
  return typeof value === "number" && Object.hasOwn(SIZE_WORKDAYS, value);
}

/** Dates are calendar days stored as UTC midnight, like every due date. */
export function suggestedDue(size: TaskSize, start: Date): Date {
  const day = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), start.getUTCDate()));
  for (let left: number = SIZE_WORKDAYS[size]; left > 0;) {
    day.setUTCDate(day.getUTCDate() + 1);
    if (day.getUTCDay() % 6 !== 0) left--;
  }
  return day;
}
