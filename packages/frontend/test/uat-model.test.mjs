import assert from "node:assert/strict";
import { test } from "node:test";
import {
  diffWords,
  firstStep,
  isQuiet,
  matchesFilter,
  runLabel,
  runTitle,
  stepStates,
  stepViews,
} from "../app/(app)/uat/uat-model.ts";

const steps = [1, 2, 3, 4].map((position) => ({
  position,
  action: `Do ${position}`,
  expected: "",
}));
const run = (change) => ({
  id: "r",
  number: 1,
  status: "failed",
  from_step: 1,
  agent: "Codex",
  started_at: "2026-10-16T10:00:00Z",
  finished_at: null,
  total: 4,
  passed: 2,
  failed: 1,
  blocked: 0,
  skipped: 0,
  failed_step: 3,
  steps,
  results: [],
  ...change,
});
const result = (position, status = "passed") => ({
  position,
  status,
  created_at: `2026-10-16T10:0${position}:00Z`,
});
const flow = (latest_run) => ({ steps, step_count: 4, latest_run });

test("a run says how far it got", () => {
  assert.equal(runTitle(run()), "Failed at step 3 of 4");
  assert.equal(runTitle(run({ status: "blocked" })), "Stopped at step 3 of 4");
  assert.equal(
    runTitle(run({ status: "failed", failed_step: null })),
    "Failed before any step was reported"
  );
  const passed = { status: "passed", passed: 4, failed: 0, failed_step: null };
  assert.equal(runTitle(run(passed)), "All 4 steps passed");
  assert.equal(runTitle(run({ ...passed, passed: 3, skipped: 1 })), "3 of 4 steps passed");
  // From step 3, only two steps count.
  assert.equal(
    runTitle(run({ ...passed, from_step: 3, total: 2, passed: 2 })),
    "All 2 steps passed"
  );
  assert.equal(runLabel(null), "Not run yet");
});

test("the list's bars match a run, also one that starts later", () => {
  assert.deepEqual(stepStates(flow(run())), ["passed", "passed", "failed", "unreached"]);
  const later = run({
    status: "running",
    from_step: 2,
    total: 3,
    passed: 1,
    failed: 0,
    failed_step: null,
  });
  assert.deepEqual(stepStates(flow(later)), ["earlier", "passed", "running", "waiting"]);
  assert.equal(runLabel(later), "On step 3");
  assert.deepEqual(stepStates(flow(null)), Array(4).fill("untried"));
});

test("steps show what the run reported and what is next", () => {
  const live = run({ status: "running", failed_step: null, results: [result(1), result(2)] });
  const views = stepViews(flow(null), live, false);
  assert.deepEqual(
    views.map((view) => view.state),
    ["passed", "passed", "running", "waiting"]
  );
  assert.equal(firstStep(live, views), 3);
  assert.equal(firstStep(run(), stepViews(flow(null), run(), false)), 3);
  assert.equal(stepViews(flow(null), null, true)[0].state, "loading");
});

test("a run keeps the steps it was started with", () => {
  const edited = { ...flow(null), steps: steps.slice(0, 1) };
  assert.equal(stepViews(edited, run(), false).length, 4);
});

test("a run nobody reports on turns quiet, a finished one never does", () => {
  const live = run({ status: "running", results: [result(2)] });
  assert.equal(isQuiet(live, Date.parse("2026-10-16T10:11:00Z")), false);
  assert.equal(isQuiet(live, Date.parse("2026-10-16T10:13:00Z")), true);
  assert.equal(isQuiet(run(), Date.parse("2026-10-17T10:00:00Z")), false);
});

test("blocked runs count as failing", () => {
  assert.ok(matchesFilter(flow(run({ status: "blocked" })), "failing"));
  assert.ok(!matchesFilter(flow(run({ status: "running" })), "failing"));
  assert.ok(matchesFilter(flow(null), "never"));
});

test("the difference marks only the words that changed", () => {
  const changed = (parts) => parts.filter((part) => part.changed).map((part) => part.text);
  const [wanted, got] = diffWords("The total drops to 170.", "The total stays at 189.");
  assert.deepEqual(changed(wanted), ["drops", "to", "170."]);
  assert.deepEqual(changed(got), ["stays", "at", "189."]);
});
