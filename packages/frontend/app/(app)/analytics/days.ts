// Calendar days as whole numbers (days since 1970), so every sum on this page
// is plain subtraction and no time zone can move a bar by a day.

import { shortDay } from "@mokara/shared/format";

const DAY = 86_400_000;

/** A due date or a server bucket: the date is written in the text itself. */
export const calendarDay = (iso: string) => Date.parse(iso.slice(0, 10)) / DAY;

/** The day something happened where the reader is. */
export function localDay(at: string | number | Date) {
  const date = new Date(at);
  return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / DAY;
}

export const dateOf = (day: number) => new Date(day * DAY);
export const isoDay = (day: number) => dateOf(day).toISOString().slice(0, 10);

/** "Dec 23", with the year once it isn't this one. */
export const dayName = (day: number, today = localDay(Date.now())) =>
  shortDay(dateOf(day), dateOf(today), "UTC");
