import assert from "node:assert/strict";
import { test } from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Timeline } from "../app/(app)/analytics/Timeline.tsx";
import { calendarDay } from "../app/(app)/analytics/days.ts";
import { groupTasks, lane, story, verdict } from "../app/(app)/analytics/timeline-model.ts";

const october = (day) => calendarDay(`2026-10-${String(day).padStart(2, "0")}`);
const noon = (day) => `2026-10-${String(day).padStart(2, "0")}T12:00:00`;
const dayZero = october(1) - 1;
const today = october(16);
const task = {
  id: "reopened",
  title: "Reopened work",
  status: "done",
  created_at: noon(10),
  started_at: noon(11),
  due_date: "2026-10-20",
  completed_at: noon(12),
  size: 3,
  start_date: null,
  due_changes: [{ from_due: "2026-10-15", to_due: "2026-10-20", changed_at: noon(13) }],
};
/** First and last day of each bar, both included. */
const bars = (value) =>
  Object.fromEntries(
    lane(value, today).bars.map(({ kind, from, to }) => [kind, [from - dayZero, to - 1 - dayZero]])
  );
function render(tasks) {
  return renderToStaticMarkup(React.createElement(Timeline, { tasks, today, onOpen() {} }));
}

for (const status of ["todo", "in_progress"]) {
  test(`reopened ${status} work ignores its old finish and stays unfinished`, () => {
    const reopened = { ...task, status };
    const item = lane(reopened, today);
    assert.equal(item.finished, null);
    assert.deepEqual(bars(reopened), { planned: [10, 20], active: [11, 16] });
    assert.deepEqual(item.moved, [october(15)]);
    assert.deepEqual(lane({ ...reopened, completed_at: null }, today), item);
    assert.ok(!render([reopened]).includes('data-kind="tick"'));
  });
}

test("finishing again moves the finish to the latest day", () => {
  assert.equal(lane(task, today).finished, october(12));
  const again = { ...task, completed_at: noon(16) };
  assert.equal(lane(again, today).finished, october(16));
  assert.equal(render([again]).split('data-kind="tick"').length - 1, 1);
});

test("late unfinished work runs through today and keeps its deadline", () => {
  const late = { ...task, status: "in_progress", due_date: "2026-10-14" };
  assert.deepEqual(bars(late), { planned: [10, 14], active: [11, 14], late: [15, 16] });
  assert.equal(lane(late, today).late, 2);
  assert.match(render([late]), /2 days late/);
  assert.equal(groupTasks([late], today)[0].id, "late");
  assert.equal(verdict(lane(late, today), today).bad, true);
});

test("a late finish keeps its own day and stops there", () => {
  const late = { ...task, due_date: "2026-10-11", completed_at: noon(14) };
  assert.deepEqual(bars(late), { planned: [10, 11], done: [11, 11], late: [12, 14] });
  assert.equal(lane(late, today).late, 0);
  assert.equal(verdict(lane(late, today), today).text, "Finished 3 days late.");
});

test("work marked done without being started shows on its finish day", () => {
  const direct = { ...task, started_at: null };
  assert.deepEqual(bars(direct), { planned: [10, 12], done: [12, 12] });
  assert.ok(render([direct]).includes('data-kind="tick"'));
});

test("what happened is told in order, without the first deadline", () => {
  const value = {
    ...task,
    due_changes: [
      { from_due: null, to_due: "2026-10-15", changed_at: noon(10) },
      ...task.due_changes,
    ],
  };
  assert.deepEqual(
    story(value, lane(value, today)).map((event) => event.title),
    ["Created", "Started", "Finished", "Deadline moved"]
  );
});

test("a start date moves the plan, and late or early starts are told against it", () => {
  const later = {
    ...task,
    status: "todo",
    started_at: null,
    completed_at: null,
    start_date: "2026-10-18",
  };
  assert.deepEqual(bars(later), { planned: [18, 20] });
  assert.match(render([later]), /size-badge/);
  const begun = { ...later, status: "in_progress", start_date: "2026-10-13", started_at: noon(15) };
  assert.deepEqual(bars(begun), { planned: [13, 20], active: [15, 16] });
  const note = (value) =>
    story(value, lane(value, today)).find((event) => event.title === "Started").note;
  assert.equal(note(begun), "2 days after the planned start");
  assert.equal(note({ ...begun, start_date: "2026-10-15" }), "On the planned day");
  assert.equal(note({ ...begun, start_date: "2026-10-16" }), "1 day before the planned start");
  assert.equal(note({ ...begun, start_date: null }), "5 days after it was created");
  // A deadline before the start date still leaves something to see.
  assert.deepEqual(bars({ ...later, start_date: "2026-10-25" }), { planned: [20, 20] });
});

test("a workspace without due dates says what to do", () => {
  const html = render([]);
  assert.match(html, /No tasks with a due date/);
  assert.ok(!html.includes("timeline-row"));
});
