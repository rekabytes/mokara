import assert from "node:assert/strict";
import { test } from "node:test";
import { bytesText, inWords } from "../src/format.ts";
import { GiB, MiB } from "../src/limits.ts";
import {
  FREE_PLAN,
  isPaidPlan,
  PAID_PLANS,
  paidPlanNames,
  planInfo,
  PLANS,
  priceText,
} from "../src/plans.ts";
import { isUsername } from "../src/usernames.ts";

test("every plan costs more and holds at least as much as the one before it", () => {
  assert.equal(FREE_PLAN.monthlyUsd, 0);
  for (const [index, plan] of PLANS.entries()) {
    const before = PLANS[index - 1];
    if (!before) continue;
    assert.ok(plan.monthlyUsd > before.monthlyUsd, `${plan.id} price`);
    for (const [limit, value] of Object.entries(plan.limits))
      assert.ok(value >= before.limits[limit], `${plan.id} ${limit}`);
  }
});

test("only open plans with a price can be bought, and an unknown plan reads as Free", () => {
  assert.deepEqual(
    PAID_PLANS,
    PLANS.filter((plan) => plan.open && plan.id !== "free").map((plan) => plan.id)
  );
  assert.equal(isPaidPlan("free"), false);
  assert.equal(planInfo("gold"), FREE_PLAN);
  assert.ok(paidPlanNames("or").includes(planInfo(PAID_PLANS[0]).name));
  for (const plan of PAID_PLANS) {
    const { monthlyUsd } = planInfo(plan);
    assert.equal(priceText({ plan, interval: "monthly" }), `$${monthlyUsd} a month`);
    assert.equal(priceText({ plan, interval: "yearly" }), `$${monthlyUsd * 10} a year`);
  }
});

test("sizes and small numbers read naturally", () => {
  assert.deepEqual([512, 18_432, 1.5 * MiB, 25 * MiB, 10 * GiB].map(bytesText), [
    "512 B",
    "18 KB",
    "1.5 MB",
    "25 MB",
    "10 GB",
  ]);
  assert.deepEqual([3, 10, 11].map(inWords), ["three", "ten", "11"]);
});

test("usernames keep to their rule", () => {
  assert.deepEqual(["ab", "abc", "a_9", "Abc", "a-b", "a".repeat(21)].map(isUsername), [
    false,
    true,
    true,
    false,
    false,
    false,
  ]);
});
