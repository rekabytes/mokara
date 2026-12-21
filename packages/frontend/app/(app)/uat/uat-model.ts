import { atomWithRefresh, unwrap } from "jotai/utils";
import { normalizeError, type NormalizedError } from "@/lib/errors";
import type { UatFlowSummary, UatRunSummary, UatWebsite } from "@/lib/uat";

export type UatFilter = "all" | "failing" | "passing" | "never";
export type FlowState = "failing" | "passing" | "running" | "never";

export const FILTERS: { id: UatFilter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "failing", label: "Failing" },
  { id: "passing", label: "Passing" },
  { id: "never", label: "Not run" },
];

export const ENVIRONMENT_LABELS = {
  production: "Production",
  staging: "Staging",
  preview: "Preview",
  local: "Local",
} as const;

type Loaded<T> = { data: T; error: null } | { data: null; error: NormalizedError };

/**
 * A server read that keeps showing the last result while it refreshes, so the
 * page can poll a running run without flashing a loading state. Failures come
 * back as values instead of throwing into the render.
 */
export function liveResource<T>(load: (signal: AbortSignal) => Promise<T>) {
  const base = atomWithRefresh(async (_get, { signal }): Promise<Loaded<T> | null> => {
    if (typeof window === "undefined") return null;
    try {
      return { data: await load(signal), error: null };
    } catch (error) {
      return { data: null, error: normalizeError(error) };
    }
  });
  return { base, view: unwrap(base, (previous) => previous ?? null) };
}

export function flowState(flow: UatFlowSummary): FlowState {
  const run = flow.latest_run;
  if (!run) return "never";
  if (run.status === "running") return "running";
  return run.status === "passed" ? "passing" : "failing";
}

export function matchesFilter(flow: UatFlowSummary, filter: UatFilter) {
  if (filter === "all") return true;
  const state = flowState(flow);
  if (filter === "failing") return state === "failing";
  if (filter === "passing") return state === "passing";
  return state === "never";
}

export function matchesQuery(flow: UatFlowSummary, website: UatWebsite | undefined, query: string) {
  const needle = query.trim().toLowerCase();
  if (!needle) return true;
  return [flow.name, flow.key, flow.start_url, website?.name ?? ""].some((value) =>
    value.toLowerCase().includes(needle)
  );
}

export function host(url: string) {
  try {
    return new URL(url).host;
  } catch {
    return url;
  }
}

export function websiteInitial(website: UatWebsite) {
  return (website.name.trim()[0] ?? host(website.base_url)[0] ?? "W").toUpperCase();
}

const relative = new Intl.RelativeTimeFormat(undefined, { numeric: "auto" });

export function timeAgo(iso: string, now = Date.now()) {
  const seconds = Math.round((new Date(iso).getTime() - now) / 1000);
  const units: [Intl.RelativeTimeFormatUnit, number][] = [
    ["day", 86_400],
    ["hour", 3_600],
    ["minute", 60],
  ];
  for (const [unit, size] of units)
    if (Math.abs(seconds) >= size) return relative.format(Math.round(seconds / size), unit);
  return "just now";
}

export function runLabel(run: UatRunSummary) {
  if (run.status === "running") return "Running";
  if (run.status === "passed") return "Passed";
  const word = run.status === "blocked" ? "Blocked" : "Failed";
  return run.failed_step == null
    ? `${word} · no steps reported`
    : `${word} at step ${run.failed_step}`;
}

export type DiffPart = { text: string; changed: boolean };

/**
 * Word diff between the expected and observed text. Each side keeps its own
 * words, with the ones missing from the other side marked as changed.
 */
export function diffWords(expected: string, observed: string): [DiffPart[], DiffPart[]] {
  const a = expected.split(/(\s+)/).filter(Boolean);
  const b = observed.split(/(\s+)/).filter(Boolean);
  const key = (word: string | undefined) => (word ?? "").toLowerCase().replace(/[.,!?;:"']/g, "");
  // Longest common subsequence, stored flat: cell (i, j) is table[i * width + j].
  const width = b.length + 1;
  const table = new Array<number>((a.length + 1) * width).fill(0);
  const cell = (i: number, j: number) => table[i * width + j] ?? 0;
  for (let i = a.length - 1; i >= 0; i--)
    for (let j = b.length - 1; j >= 0; j--)
      table[i * width + j] =
        key(a[i]) === key(b[j]) ? cell(i + 1, j + 1) + 1 : Math.max(cell(i + 1, j), cell(i, j + 1));
  const left: DiffPart[] = [];
  const right: DiffPart[] = [];
  let i = 0;
  let j = 0;
  while (i < a.length || j < b.length) {
    const word = { left: a[i] ?? "", right: b[j] ?? "" };
    if (i < a.length && j < b.length && key(word.left) === key(word.right)) {
      left.push({ text: word.left, changed: false });
      right.push({ text: word.right, changed: false });
      i++;
      j++;
    } else if (j < b.length && (i >= a.length || cell(i, j + 1) >= cell(i + 1, j))) {
      right.push({ text: word.right, changed: word.right.trim() !== "" });
      j++;
    } else {
      left.push({ text: word.left, changed: word.left.trim() !== "" });
      i++;
    }
  }
  return [left, right];
}
