import type {
  UatFlowDetail,
  UatFlowSummary,
  UatRunDetail,
  UatRunSummary,
  UatStepResult,
  UatStepStatus,
  UatWebsite,
} from "@/lib/uat";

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

const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
const relative = new Intl.RelativeTimeFormat("en", { numeric: "auto" });

export function timeAgo(iso: string, now = Date.now()) {
  const seconds = Math.round((new Date(iso).getTime() - now) / 1000);
  const units: [Intl.RelativeTimeFormatUnit, number][] = [
    ["day", 86_400],
    ["hour", 3_600],
    ["minute", 60],
  ];
  for (const [unit, size] of units)
    if (Math.abs(seconds) >= size)
      return capital(relative.format(Math.round(seconds / size), unit));
  return "Just now";
}

/** The step the agent is on, going by how many it has reported. */
const currentStep = (run: UatRunSummary) =>
  Math.min(
    run.from_step + run.passed + run.failed + run.blocked + run.skipped,
    run.from_step + Math.max(0, run.total - 1)
  );

export function runLabel(run: UatRunSummary | null) {
  if (!run) return "Not run yet";
  if (run.status === "running") return `On step ${currentStep(run)}`;
  if (run.status === "passed") return "Passed";
  const word = run.status === "blocked" ? "Blocked" : "Failed";
  return run.failed_step === null ? word : `${word} at step ${run.failed_step}`;
}

/** The first line about a run: how far it got. */
export function runTitle(run: UatRunSummary) {
  const last = run.from_step + run.total - 1;
  if (run.status === "running") return `Step ${currentStep(run)} of ${last}`;
  if (run.status === "passed")
    return run.passed === run.total
      ? `All ${count(run.total, "step")} passed`
      : `${run.passed} of ${count(run.total, "step")} passed`;
  const word = run.status === "failed" ? "Failed" : "Stopped";
  return run.failed_step === null
    ? `${word} before any step was reported`
    : `${word} at step ${run.failed_step} of ${last}`;
}

export const count = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

export type StepState =
  | UatStepStatus
  | "running"
  /** Later in a run that is still going. */
  | "waiting"
  /** There is no run. */
  | "untried"
  | "unreached"
  /** Before the step this run started from. */
  | "earlier"
  | "loading";

export const STEP_WORDS: Record<StepState, string> = {
  passed: "Passed",
  failed: "Failed",
  blocked: "Blocked",
  skipped: "Skipped",
  running: "Testing now",
  waiting: "Waiting",
  untried: "Not run yet",
  unreached: "Not reached",
  earlier: "Not in this run",
  loading: "",
};

export type StepView = {
  position: number;
  action: string;
  expected: string;
  result: UatStepResult | null;
  state: StepState;
};

/** Each step with what the run says about it. A run keeps the steps as they
 * were when it started, so an edited test still shows its old runs correctly. */
export function stepViews(
  flow: UatFlowDetail,
  run: UatRunDetail | null,
  loading: boolean
): StepView[] {
  const steps = run ? run.steps : flow.steps;
  const results = new Map(run?.results.map((result) => [result.position, result]));
  const next =
    run?.status === "running"
      ? steps.find((step) => step.position >= run.from_step && !results.has(step.position))
          ?.position
      : undefined;
  return steps.map((step) => {
    const result = results.get(step.position) ?? null;
    let state: StepState = "untried";
    if (result) state = result.status;
    else if (loading) state = "loading";
    else if (!run) state = "untried";
    else if (step.position < run.from_step) state = "earlier";
    else if (step.position === next) state = "running";
    else state = run.status === "running" ? "waiting" : "unreached";
    return { ...step, result, state };
  });
}

/** One mark per step for the list, which only knows the run's totals. */
export function stepStates(flow: UatFlowSummary): StepState[] {
  const run = flow.latest_run;
  const steps = run ? run.from_step + run.total - 1 : flow.step_count;
  const reported = run ? run.passed + run.failed + run.blocked + run.skipped : 0;
  return Array.from({ length: steps }, (_, index): StepState => {
    const step = index + 1;
    if (!run) return "untried";
    if (step < run.from_step) return "earlier";
    if (step === run.failed_step) return run.status === "blocked" ? "blocked" : "failed";
    if (step < run.from_step + reported) return "passed";
    if (run.status !== "running") return "unreached";
    return step === run.from_step + reported ? "running" : "waiting";
  });
}

/** The step worth reading first. */
export function firstStep(run: UatRunDetail | null, views: StepView[]) {
  return (
    run?.failed_step ??
    views.find((view) => view.state === "running")?.position ??
    run?.from_step ??
    1
  );
}

const QUIET_MS = 10 * 60_000;

/** A run whose agent hasn't reported for a while. It may have been closed, and
 * only starting again ends such a run. */
export function isQuiet(run: UatRunDetail, now = Date.now()) {
  if (run.status !== "running") return false;
  const latest = Math.max(
    Date.parse(run.started_at),
    ...run.results.map((result) => Date.parse(result.created_at))
  );
  return now - latest > QUIET_MS;
}

export type LogLevel = "error" | "warn" | "info";

export function logLevel(line: string): LogLevel {
  if (/\b(error|exception|uncaught|failed)\b|\s5\d\d\b/i.test(line)) return "error";
  if (/\b(warn|warning)\b|\s4\d\d\b/i.test(line)) return "warn";
  return "info";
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
