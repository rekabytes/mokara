import { test } from "node:test";
import assert from "node:assert/strict";
import { goal } from "./fixtures/kpi-goals.mjs";
import { nextPeriodDates } from "../lib/kpi-periods.ts";
import { kpiGoalPeriodsSchema, kpiGoalHistorySchema } from "../lib/kpi-goals.ts";

test("monthly and quarterly presets handle year boundaries and leap months", () => {
  for (const [end, months, start, finish] of [
    ["2026-10-31", 1, "2026-11-01", "2026-11-30"],
    ["2026-12-31", 3, "2027-01-01", "2027-03-31"],
    ["2028-01-31", 1, "2028-02-01", "2028-02-29"],
    ["2026-01-31", 1, "2026-02-01", "2026-02-28"],
    ["2026-10-14", 1, "2026-10-15", "2026-11-14"],
    ["2026-01-30", 1, "2026-01-31", "2026-02-27"],
  ])
    assert.deepEqual(nextPeriodDates(end, months), { start_date: start, end_date: finish });
});
test("a period keeps its raw results, and history from before periods still reads", () => {
  const previous = {
    ...goal,
    id: "33333333-3333-4333-8333-333333333333",
    current_value: "18000",
    progress: 90,
  };
  const periods = { goal: { ...goal, previous_goal_id: previous.id }, previous, next: null };
  assert.equal(kpiGoalPeriodsSchema.safeParse(periods).success, true);
  const oldSnapshot = { ...goal };
  for (const field of ["previous_goal_id", "next_goal_id", "can_create_period"])
    delete oldSnapshot[field];
  assert.equal(
    kpiGoalHistorySchema.safeParse({
      entries: [
        {
          id: goal.id,
          sequence: "1",
          kind: "created",
          author_name: "Alex",
          value: null,
          observed_on: null,
          note: "",
          revision: 1,
          snapshot: oldSnapshot,
          created_at: goal.created_at,
        },
      ],
      next_cursor: null,
    }).success,
    true
  );
});
