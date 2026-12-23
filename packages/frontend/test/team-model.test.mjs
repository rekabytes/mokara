import { test } from "node:test";
import assert from "node:assert/strict";
import {
  canManageProject,
  openTasks,
  percentDone,
  places,
  projectGroups,
} from "../app/(app)/teams/[id]/team-model.ts";
import { api } from "../lib/api.ts";

const project = (id, owner_id, scope, extra) => ({
  id,
  owner_id,
  owner_username: `${owner_id}_name`,
  scope,
  archived: false,
  task_count: 0,
  task_done_count: 0,
  ...extra,
});
const members = [
  { user_id: "alex", username: "alextan", display_name: "Alex Tan", role: "owner" },
  { user_id: "maya", username: "mayalee", display_name: null, role: "member" },
];

test("projects group as the team's, yours, then everyone else's", () => {
  const rows = [
    project("1", "maya", "personal"),
    project("2", "alex", "personal"),
    project("3", "alex", "team"),
    project("4", "left", "personal"),
    project("5", "alex", "team", { archived: true }),
  ];
  const groups = projectGroups(rows, { userId: "alex", solo: false, members });
  assert.deepEqual(
    groups.map((group) => [group.label, group.projects.map((row) => row.id)]),
    [
      ["Team", ["3"]],
      ["Yours", ["2"]],
      ["mayalee’s", ["1"]],
      ["left_name’s", ["4"]],
    ]
  );
  assert.equal(projectGroups([], { userId: "alex", solo: true, members }).length, 0);
});

test("the person who made a project can manage it, going by id and not by username", () => {
  const mine = project("1", "maya", "personal");
  assert.equal(canManageProject(mine, "maya", "member"), true);
  assert.equal(canManageProject(mine, "mayalee", "member"), false);
  assert.equal(canManageProject(mine, "someone", "owner"), true);
});

test("places follow the owner's plan on paid plans and the team itself otherwise", () => {
  const team = { member_limit: 3 };
  assert.deepEqual(places({ team, members, people: { scope: "account", used: 25, limit: 25 } }), {
    used: 25,
    limit: 25,
    shared: true,
    full: true,
  });
  assert.deepEqual(places({ team, members }), { used: 2, limit: 3, shared: false, full: false });
  assert.equal(places({ team: { member_limit: null }, members }).full, false);
});

test("open tasks run soonest first, undated last, and leave out finished ones", () => {
  const task = (id, due_date, status = "todo") => ({ id, due_date, status });
  assert.deepEqual(
    openTasks([
      task("later", "2026-12-30T00:00:00Z"),
      task("undated", null),
      task("done", "2026-12-01T00:00:00Z", "done"),
      task("soon", "2026-12-24T00:00:00Z"),
    ]).map((row) => row.id),
    ["soon", "later", "undated"]
  );
  assert.equal(percentDone(project("1", "alex", "team")), 0);
  assert.equal(percentDone({ task_count: 3, task_done_count: 2 }), 67);
});

test("a changed logo gets a new address, so an open page can't keep the old picture", () => {
  assert.notEqual(api.teamLogoUrl("team", 1), api.teamLogoUrl("team", 2));
  assert.match(api.teamLogoUrl("team"), /\/teams\/team\/logo$/);
});
