import assert from "node:assert/strict";
import { test } from "node:test";
import { planOffer, priceText, PRICING_OFFER, startsFree, TERMS_OFFER } from "../src/plan-offer.ts";
import {
  bytesText,
  count,
  fullDay,
  inWords,
  momentText,
  recentDay,
  shortDay,
  timeAgo,
} from "../src/format.ts";
import { GiB, MiB } from "../src/limits.ts";
import { FREE_PLAN, isPaidPlan, PAID_PLANS, paidPlanNames, planInfo, PLANS } from "../src/plans.ts";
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

test("monthly starts with a free month and yearly is paid on the first day", () => {
  const today = new Date(2026, 11, 27);
  const monthly = { plan: "starter", interval: "monthly" };
  const first = planOffer(monthly, true, today);
  assert.equal(`${first.name}, ${first.free}`, "Starter monthly, 1 month free");
  assert.equal(
    first.detail,
    "$0 today, then $4 a month from January 26, 2027. Cancel before then and you pay nothing."
  );
  assert.equal(first.action, "Start 1 month free");

  const later = planOffer(monthly, false, today);
  assert.equal(later.free, null);
  assert.equal(later.detail, "$4 a month. Cancel whenever you like.");
  assert.equal(later.action, "Upgrade to Starter");

  // The same for everyone: having had a plan before changes nothing about a year.
  for (const canStartFree of [true, false]) {
    const year = planOffer({ plan: "pro", interval: "yearly" }, canStartFree, today);
    assert.equal(`${year.name}, ${year.free}`, "Pro yearly, 2 months free");
    assert.equal(year.detail, "$150 today for 12 months, instead of $180.");
    assert.equal(year.action, "Pay $150 for 1 year");
    assert.doesNotMatch(JSON.stringify(year), /\$0|1 month free|30 days/);
  }
  assert.deepEqual([startsFree("monthly"), startsFree("yearly")], [true, false]);
  assert.match(
    PRICING_OFFER.yearlyQuestion.answer,
    /Starter is \$40 instead of \$48, and Pro is \$150/
  );
  assert.match(TERMS_OFFER.join(" "), /30 days free.*charges the whole year on the day/);
});

test("a day and a time read the same everywhere", () => {
  const now = new Date(2026, 11, 27, 12, 0);
  const before = (minutes) => new Date(now.getTime() - minutes * 60_000);
  assert.equal(timeAgo(before(0.5), now), "just now");
  assert.equal(timeAgo(before(-5), now), "just now"); // a clock that runs ahead
  assert.equal(timeAgo(before(12), now), "12m ago");
  assert.equal(timeAgo(before(130), now), "2h ago");
  assert.equal(timeAgo(before(3 * 1440), now), "3d ago");
  assert.equal(timeAgo(before(10 * 1440), now), "Dec 17");
  assert.equal(recentDay(before(60), now), "Today");
  assert.equal(recentDay(before(13 * 60), now), "Yesterday");
  assert.equal(recentDay(before(5 * 1440), now), "Dec 22");
  // The year shows once the day could be mistaken for another year's.
  assert.equal(shortDay(new Date(2027, 0, 5), now), "Jan 5");
  assert.equal(shortDay(new Date(2026, 0, 5), now), "Jan 5");
  assert.equal(shortDay(new Date(2028, 0, 5), now), "Jan 5, 2028");
  assert.equal(shortDay(new Date(2025, 11, 20), now), "Dec 20, 2025");
  assert.equal(shortDay("2026-12-27", now, "UTC"), "Dec 27");
  assert.equal(fullDay("2026-12-27", "UTC"), "December 27, 2026");
  assert.match(momentText(now), /^Dec 27, 2026, 12:00\sPM$/);
  assert.deepEqual(
    [count(1, "task"), count(2, "task"), count(2, "person", "people"), count(2000, "file")],
    ["1 task", "2 tasks", "2 people", "2,000 files"]
  );
});
