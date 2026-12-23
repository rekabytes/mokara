import assert from "node:assert/strict";
import { test } from "node:test";
import { latestStart, planProblem, SIZES, suggestedDue } from "../lib/task-plan.ts";
import * as server from "../../backend/src/lib/task-plan.ts";

test("the due date skips weekends", () => {
  // Wednesday 23 December 2026
  const due = (size) => suggestedDue(size, "2026-12-23");
  assert.deepEqual(
    SIZES.map(({ size }) => due(size)),
    ["2026-12-23", "2026-12-24", "2026-12-28", "2026-12-30", "2027-01-06"]
  );
  assert.equal(suggestedDue(4, "2027-01-05"), "2027-01-12");
  assert.equal(suggestedDue(2, "2026-12-26"), "2026-12-28");
  assert.equal(suggestedDue(4, "2027-01-05T00:00:00.000Z"), "2027-01-12");
});

test("the web app and the server suggest the same dates", () => {
  assert.deepEqual(
    Object.fromEntries(SIZES.map(({ size, workdays }) => [size, workdays])),
    server.SIZE_WORKDAYS
  );
  for (let day = 1; day <= 28; day++) {
    const start = `2027-02-${String(day).padStart(2, "0")}`;
    for (const { size } of SIZES)
      assert.equal(
        server.suggestedDue(size, new Date(start)).toISOString().slice(0, 10),
        suggestedDue(size, start)
      );
  }
});

test("dates that can't work are explained with a better one", () => {
  const plan = (value) => planProblem({ size: 4, start: "2026-12-23", ...value });
  assert.equal(plan({ due: null }), null);
  assert.equal(plan({ due: "2026-12-30" }), null);
  assert.deepEqual(plan({ due: "2026-12-28" }), {
    text: "3 working days from start to due date, for about a week of work.",
    due: "2026-12-30",
  });
  assert.equal(plan({ due: "2026-12-20" }).text, "The due date is before the start date.");
  assert.equal(plan({ size: null, due: "2026-12-20" }).due, null);
  assert.equal(plan({ size: null, due: "2026-12-24" }), null);
});

test("the latest start leaves enough working days", () => {
  assert.equal(latestStart(1, "2026-12-30"), "2026-12-30");
  assert.equal(latestStart(3, "2026-12-30"), "2026-12-25");
  assert.equal(latestStart(4, "2027-01-12T00:00:00.000Z"), "2027-01-05");
  // Starting that day never earns a "too soon" warning.
  for (const { size } of SIZES)
    for (const due of ["2027-01-15", "2027-01-16", "2027-01-18"])
      assert.equal(planProblem({ size, start: latestStart(size, due), due }), null);
  // Due on a Sunday: the work ends the Friday before.
  assert.equal(latestStart(2, "2026-12-27"), "2026-12-24");
});
