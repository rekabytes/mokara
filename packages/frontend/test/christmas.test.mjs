import { test } from "node:test";
import assert from "node:assert/strict";
import { isChristmas, taskBulbs } from "../lib/christmas.ts";

test("the theme ends when January 1 is over in Malaysia", () => {
  assert.equal(isChristmas(Date.parse("2026-12-25T00:00:00Z")), true);
  assert.equal(isChristmas(Date.parse("2027-01-01T23:59:59+08:00")), true);
  assert.equal(isChristmas(Date.parse("2027-01-02T00:00:00+08:00")), false);
});

test("a short list has one bulb per task, lit when it is done", () => {
  assert.deepEqual(taskBulbs(9, 2, 600), { count: 9, lit: 2 });
  assert.deepEqual(taskBulbs(9, 0, 600), { count: 9, lit: 0 });
  assert.deepEqual(taskBulbs(9, 9, 600), { count: 9, lit: 9 });
});

test("a long list shares its bulbs, and lights them all only when finished", () => {
  assert.deepEqual(taskBulbs(200, 100, 600), { count: 24, lit: 12 });
  assert.deepEqual(taskBulbs(200, 1, 600), { count: 24, lit: 1 });
  assert.deepEqual(taskBulbs(200, 199, 600), { count: 24, lit: 23 });
  assert.deepEqual(taskBulbs(200, 200, 600), { count: 24, lit: 24 });
});
