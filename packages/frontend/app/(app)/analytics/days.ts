// Calendar days as whole numbers (days since 1970), so every sum on this page
// is plain subtraction and no time zone can move a bar by a day.

const DAY = 86_400_000;
const words = new Intl.DateTimeFormat("en", { month: "short", day: "numeric", timeZone: "UTC" });
const wordsWithYear = new Intl.DateTimeFormat("en", { dateStyle: "medium", timeZone: "UTC" });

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
export function dayName(day: number, today = localDay(Date.now())) {
  const date = dateOf(day);
  const thisYear = date.getUTCFullYear() === dateOf(today).getUTCFullYear();
  return (thisYear || Math.abs(day - today) < 120 ? words : wordsWithYear).format(date);
}

export const count = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
