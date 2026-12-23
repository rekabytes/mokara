import assert from "node:assert/strict";
import { test } from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ActivityTable } from "../app/(app)/analytics/ActivityTable.tsx";
import { calendarDay, isoDay } from "../app/(app)/analytics/days.ts";
import {
  buckets,
  changeText,
  counted,
  dailyCounts,
  finishFacts,
  periodTotals,
} from "../app/(app)/analytics/overview-model.ts";

const last = calendarDay("2026-10-31");
/** Running totals as the API sends them, from what happened each day. */
function history(days, { range = 91, before = 0 } = {}) {
  let created = before,
    completed = before;
  return {
    range,
    series: days.map(([made, finished], index) => ({
      date: isoDay(last - days.length + 1 + index),
      created: (created += made),
      in_progress: 0,
      completed: (completed += finished),
      canceled: 0,
    })),
    totals: { open: 2, in_progress: 1, completed: 3, canceled: 4 },
  };
}
const steady = (length) => Array.from({ length }, () => [2, 1]);

test("a day's own number is the step between two running totals", () => {
  const days = dailyCounts(
    history([
      [3, 0],
      [0, 2],
      [1, 1],
    ])
  );
  assert.deepEqual(
    [...days.values()],
    [
      { created: 3, finished: 0 },
      { created: 0, finished: 2 },
      { created: 1, finished: 1 },
    ]
  );
});

test("a full answer never shows its opening total as one busy day", () => {
  const data = history(steady(91), { before: 500 });
  assert.equal(dailyCounts(data).size, 90);
  assert.ok(buckets(data, 90).every((bar) => bar.created <= 14));
});

test("every period keeps its length and ends on the last day", () => {
  const data = history(steady(91));
  assert.equal(buckets(data, 14).length, 14);
  assert.equal(buckets(data, 30).length, 30);
  const weeks = buckets(data, 90);
  assert.equal(weeks.length, 13);
  assert.equal(weeks.at(-1).to, last);
  assert.equal(weeks[0].from, last - 89);
  assert.equal(
    weeks.reduce((sum, bar) => sum + bar.finished, 0),
    90
  );
});

test("a period compares with the same length before it, only when that is known", () => {
  const data = history([...steady(61), ...Array.from({ length: 30 }, () => [0, 2])]);
  assert.deepEqual(periodTotals(data, 30), { created: 0, finished: 60, change: 30 });
  assert.equal(periodTotals(data, 90).change, null);
  assert.equal(periodTotals(history(steady(5)), 14).change, null);
  assert.equal(changeText(30, 30), "30 more than the 30 days before");
  assert.equal(changeText(-1, 14), "1 fewer than the 14 days before");
});

test("current counts come from the totals and leave canceled tasks out", () => {
  assert.equal(counted(history(steady(3)).totals), 6);
});

test("deadlines met and the usual time only count finished tasks in the period", () => {
  const at = (day) => `${isoDay(day)}T12:00:00`;
  const task = (change) => ({
    id: "t",
    title: "Task",
    status: "done",
    created_at: at(last - 20),
    started_at: at(last - 6),
    completed_at: at(last - 2),
    due_date: isoDay(last - 2),
    due_changes: [],
    ...change,
  });
  assert.deepEqual(
    finishFacts(
      [
        task({}),
        task({ due_date: isoDay(last - 3) }),
        task({ started_at: null }),
        // Reopened: the old finish no longer counts.
        task({ status: "in_progress" }),
        task({ completed_at: at(last - 40) }),
      ],
      14,
      last
    ),
    { finished: 3, met: 2, usual: 4 }
  );
  assert.equal(finishFacts([], 14, last).usual, null);
});

test("the table names each day and says how reopened work counts", () => {
  const html = renderToStaticMarkup(
    React.createElement(ActivityTable, { bars: buckets(history(steady(20)), 14), today: last })
  );
  assert.ok(html.indexOf("Today") < html.indexOf("Oct 30"));
  assert.match(html, /reopened and finished again counts each time/);
  const stale = renderToStaticMarkup(
    React.createElement(ActivityTable, { bars: buckets(history(steady(20)), 14), today: last + 1 })
  );
  assert.doesNotMatch(stale, /Today/);
});
