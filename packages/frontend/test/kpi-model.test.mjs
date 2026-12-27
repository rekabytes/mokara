import assert from "node:assert/strict";
import { test } from "node:test";
import {
  amount,
  cadence,
  kpiGroups,
  kpiToday,
  periodName,
  timeLeft,
} from "../app/(app)/analytics/kpi-model.ts";
import { goalValue } from "../lib/kpi-goals.ts";

const today = "2026-12-23";
const goal = (id, start_date, end_date, change) => ({
  id,
  start_date,
  end_date,
  archived: false,
  next_goal_id: null,
  ...change,
});
const december = goal("dec", "2026-12-01", "2026-12-31", { next_goal_id: "jan" });

test("running KPIs come first, then the ones that haven't started", () => {
  const groups = kpiGroups(
    [
      goal("jan", "2027-01-01", "2027-01-31"),
      december,
      goal("nov", "2026-11-01", "2026-11-30", { next_goal_id: "dec" }),
      // Over, but nobody set up what comes next.
      goal("open", "2026-10-01", "2026-11-30"),
      goal("old", "2026-12-01", "2026-12-31", { archived: true }),
    ],
    today
  );
  const ids = (list) => list.map((item) => item.id);
  assert.deepEqual(ids(groups.current), ["dec", "open", "jan"]);
  assert.deepEqual(ids(groups.earlier), ["nov"]);
  assert.deepEqual(ids(groups.archived), ["old"]);
});

test("periods are named after their month when they are exactly one", () => {
  assert.equal(periodName(december, today), "December");
  assert.equal(periodName(goal("x", "2026-12-02", "2026-12-31"), today), "Dec 2 to Dec 31");
  assert.equal(cadence(december), 1);
  assert.equal(cadence(goal("q", "2026-10-01", "2026-12-31")), 3);
});

test("time left counts the last day", () => {
  assert.equal(timeLeft(december, today), "8 days left");
  assert.equal(timeLeft(december, "2026-12-31"), "Last day");
  assert.equal(timeLeft(december, "2027-01-02"), "Ended Dec 31");
});

test("typed amounts accept separators and refuse anything else", () => {
  assert.equal(amount("31,000.50"), "31000.50");
  for (const text of ["", "abc", "1.23456", "1e3", "."]) assert.equal(amount(text), null);
  assert.equal(goalValue({ measurement: "money", unit: "MYR" }, "31000.5000"), "MYR 31,000.50");
});

test("today is the reader's own day, not the UTC one", (t) => {
  const zone = process.env.TZ;
  t.after(() => {
    if (zone === undefined) delete process.env.TZ;
    else process.env.TZ = zone;
  });
  // 27 Dec, 3:30am in Malaysia.
  t.mock.timers.enable({ apis: ["Date"], now: Date.UTC(2026, 11, 26, 19, 30) });
  process.env.TZ = "Asia/Kuala_Lumpur";
  assert.equal(kpiToday(), "2026-12-27");
  process.env.TZ = "America/New_York";
  assert.equal(kpiToday(), "2026-12-26");
});
