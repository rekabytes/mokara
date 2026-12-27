// A task's size is how much work it is. The suggested due date is that many
// working days after the start.
export const SIZES = [
  { size: 1, short: "Hours", label: "A few hours", workdays: 0 },
  { size: 2, short: "1 day", label: "About a day", workdays: 1 },
  { size: 3, short: "3 days", label: "About 3 days", workdays: 3 },
  { size: 4, short: "1 week", label: "About a week", workdays: 5 },
  { size: 5, short: "2 weeks", label: "About 2 weeks", workdays: 10 },
] as const;
export type TaskSize = (typeof SIZES)[number]["size"];

export const sizeOf = (size: number | null | undefined) =>
  SIZES.find((entry) => entry.size === size) ?? null;

/** What agents read: "1 = a few hours, 2 = 1 day, …". */
export const SIZE_MEANING = SIZES.map(
  ({ size, short, label, workdays }) => `${size} = ${workdays ? short : label.toLowerCase()}`
).join(", ");

/** The day this many working days after (or before) a "2027-01-26" day. */
export function moveWorkdays(iso: string, days: number): string {
  const day = new Date(`${iso.slice(0, 10)}T00:00:00Z`);
  for (let left = Math.abs(days); left > 0;) {
    day.setUTCDate(day.getUTCDate() + Math.sign(days));
    if (day.getUTCDay() % 6 !== 0) left--;
  }
  return day.toISOString().slice(0, 10);
}

/** The due date Mokara suggests for work of this size started on this day. */
export const suggestedDue = (size: number, start: string): string =>
  moveWorkdays(start, sizeOf(size)?.workdays ?? 0);
