import { GiB, MiB } from "./limits.ts";

/** "18 KB", "1.5 MB", "10 GB". */
export function bytesText(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < MiB) return `${Math.round(bytes / 1024)} KB`;
  const [size, unit] = bytes < GiB ? [MiB, "MB"] : [GiB, "GB"];
  return `${Number((bytes / size).toFixed(1))} ${unit}`;
}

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
