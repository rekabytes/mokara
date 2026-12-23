import { test } from "node:test";
import assert from "node:assert/strict";
import { goal, list, history, result, review } from "./fixtures/kpi-goals.mjs";
import {
  goalValue,
  kpiGoalListSchema,
  kpiGoalResultSchema,
  kpiGoalHistorySchema,
  kpiGoalReviewSchema,
} from "../lib/kpi-goals.ts";
test("business KPI contracts keep exact decimals and validate history", () => {
  assert.equal(kpiGoalListSchema.safeParse(list).success, true);
  assert.equal(kpiGoalResultSchema.safeParse(result).success, true);
  assert.equal(kpiGoalHistorySchema.safeParse(history).success, true);
  assert.equal(
    kpiGoalListSchema.safeParse({ ...list, goals: [{ ...goal, target: 20000 }] }).success,
    false
  );
  assert.equal(
    kpiGoalListSchema.safeParse({ ...list, goals: [{ ...goal, progress: Infinity }] }).success,
    false
  );
  assert.equal(goalValue(goal, "999999999999.9999"), "MYR 999,999,999,999.9999");
  assert.equal(goalValue({ ...goal, measurement: "percentage" }, "95.0000"), "95%");
});
test("a review keeps real dates and finite progress", () => {
  assert.equal(kpiGoalReviewSchema.safeParse(review).success, true);
  assert.equal(kpiGoalReviewSchema.safeParse({ ...review, as_of: "invalid" }).success, false);
  const observation = {
    id: goal.id,
    observed_on: "2026-10-29",
    value: "999999999999.9999",
    progress: 100,
    author_name: "Alex",
    note: "",
    recorded_at: goal.created_at,
  };
  const measured = { ...review, observations: [observation] };
  assert.equal(kpiGoalReviewSchema.safeParse(measured).success, true);
  assert.equal(
    kpiGoalReviewSchema.safeParse({
      ...measured,
      observations: [{ ...observation, progress: Infinity }],
    }).success,
    false
  );
});
