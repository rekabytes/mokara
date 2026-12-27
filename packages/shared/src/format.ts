import { GiB, MiB } from "./limits.ts";

/** "18 KB", "1.5 MB", "10 GB". */
export function bytesText(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < MiB) return `${Math.round(bytes / 1024)} KB`;
  const [size, unit] = bytes < GiB ? [MiB, "MB"] : [GiB, "GB"];
  return `${Number((bytes / size).toFixed(1))} ${unit}`;
}

// Dates. Every date and time people read is written here, always in English and the
// same way, so one day never looks different on two pages. They are in the reader's
// time zone; "UTC" is for calendar days stored as midnight UTC.
type Moment = string | number | Date;
type Zone = "UTC" | undefined;

const DAY_MS = 86_400_000;
const write = (at: Moment, options: Intl.DateTimeFormatOptions, zone?: Zone) =>
  new Intl.DateTimeFormat("en", { ...options, timeZone: zone }).format(new Date(at));

/** "January 26, 2027" */
export const fullDay = (at: Moment, zone?: Zone): string =>
  write(at, { month: "long", day: "numeric", year: "numeric" }, zone);

/** "Jan 26", with the year when it is another one and not close to today. */
export function shortDay(at: Moment, today: Moment = Date.now(), zone?: Zone): string {
  const year = (moment: Moment) => write(moment, { year: "numeric" }, zone);
  const away = Math.abs(new Date(at).getTime() - new Date(today).getTime()) / DAY_MS;
  const near = away < 120 || year(at) === year(today);
  return write(at, { month: "short", day: "numeric", ...(near ? {} : { year: "numeric" }) }, zone);
}

/** "Tue, Jan 26" */
export const weekdayText = (at: Moment): string =>
  write(at, { weekday: "short", month: "short", day: "numeric" });
/** "Tuesday, January 26" */
export const longWeekdayText = (at: Moment): string =>
  write(at, { weekday: "long", month: "long", day: "numeric" });
/** "January 26", for a day in the coming weeks. */
export const monthDay = (at: Moment, zone?: Zone): string =>
  write(at, { month: "long", day: "numeric" }, zone);
/** "January 2027" */
export const monthYear = (at: Moment, zone?: Zone): string =>
  write(at, { month: "long", year: "numeric" }, zone);
/** "January", or "Jan" */
export const monthName = (at: Moment, length: "long" | "short", zone?: Zone): string =>
  write(at, { month: length }, zone);
/** "3:05 PM" */
export const clockText = (at: Moment): string => write(at, { hour: "numeric", minute: "2-digit" });
/** "Jan 26, 2027, 3:05 PM" */
export const momentText = (at: Moment): string =>
  write(at, { dateStyle: "medium", timeStyle: "short" });

/** "Today", "Yesterday", then "Jan 26". */
export function recentDay(at: Moment, now: Moment = Date.now()): string {
  const midnight = (moment: Moment) => new Date(moment).setHours(0, 0, 0, 0);
  const days = Math.round((midnight(now) - midnight(at)) / DAY_MS);
  return days === 0 ? "Today" : days === 1 ? "Yesterday" : shortDay(at, now);
}

/** "just now", "5m ago", "2h ago", "3d ago", then "Jan 26" after a week. */
export function timeAgo(at: Moment, now: Moment = Date.now()): string {
  const minutes = Math.floor((new Date(now).getTime() - new Date(at).getTime()) / 60_000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return hours < 168 ? `${Math.floor(hours / 24)}d ago` : shortDay(at, now);
}

/** "task" or "tasks" */
export const plural = (n: number, one: string, many = `${one}s`): string => (n === 1 ? one : many);
/** "1 task", "2 tasks", "2 people" */
export const count = (n: number, one: string, many?: string): string =>
  `${countText(n)} ${plural(n, one, many)}`;

/** "2,000" */
export const countText = (count: number): string => count.toLocaleString("en");

const WORDS = [
  "zero",
  "one",
  "two",
  "three",
  "four",
  "five",
  "six",
  "seven",
  "eight",
  "nine",
  "ten",
];
/** Small numbers as words, for sentences. */
export function inWords(count: number): string {
  return WORDS[count] ?? String(count);
}
