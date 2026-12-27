import { test } from "node:test";
import assert from "node:assert/strict";
import {
  atLimit,
  limitNote,
  listRepositories,
  repositoryStatus,
  switchedIds,
} from "../app/(app)/settings/repositories.ts";
import { ago, landing, operationName, tabFromHash } from "../app/(app)/settings/settings-model.ts";
import {
  capBytes,
  isUnlimited,
  paymentNote,
  pickChoice,
  planChoices,
  planNote,
  planRows,
} from "../app/(app)/settings/billing-copy.ts";
import { priceText } from "@mokara/shared/plans";
import { COMPARISON, PLAN_CARDS } from "../app/(marketing)/pricing/pricing-data.ts";
import { planCaps } from "../lib/plan-facts.ts";
import { signupToStart, startChoice, startPath } from "../lib/plan-choice.ts";
import { authReturnPath } from "../lib/auth-return-path.ts";

const repository = (id, enabled, available = true) => ({
  id,
  full_name: `studio/${id}`,
  installation_account: "studio",
  enabled,
  available,
  private: true,
});

test("repositories in use come first, unreachable ones last, and a switched row stays put", () => {
  const rows = [
    repository("b-gone", true, false),
    repository("a-off", false),
    repository("z-on", true),
  ];
  assert.equal(repositoryStatus(rows[0]), "unavailable");
  const ids = (list) => list.map((row) => row.id);
  assert.deepEqual(ids(listRepositories(rows, new Set(["z-on"]), "")), ["z-on", "a-off", "b-gone"]);
  const switched = rows.map((row) => (row.id === "a-off" ? { ...row, enabled: true } : row));
  assert.deepEqual(ids(listRepositories(switched, new Set(["z-on"]), "")), [
    "z-on",
    "a-off",
    "b-gone",
  ]);
  assert.deepEqual(ids(listRepositories(rows, new Set(), " A-OFF ")), ["a-off"]);
});

test("the repository limit comes from the plan, and self-hosting has none", () => {
  assert.equal(atLimit(2, 3), false);
  assert.equal(atLimit(3, 3), true);
  assert.equal(atLimit(100, null), false);
  assert.match(limitNote(1, 10), /up to 10/);
  assert.match(limitNote(10, 10), /You can use 10 at a time/);
  assert.match(limitNote(3, 3, 7), /includes 3, so 7 are paused/);
  assert.match(limitNote(3, 3, 1), /so 1 is paused/);
  assert.match(limitNote(2, 3, 7), /switch on 1 more/);
  assert.doesNotMatch(limitNote(100, null), /null|up to|at a time/);
});

test("switching saves only repositories that can be reached", () => {
  const rows = [repository("one", true), repository("two", false), repository("gone", true, false)];
  assert.deepEqual(switchedIds(rows, "two"), ["one", "two"]);
  assert.deepEqual(switchedIds(rows, "one"), []);
});

test("a return from GitHub, sign-in or payment opens its own tab and says how it went", () => {
  assert.equal(landing(""), null);
  assert.equal(landing("?github=connected").tab, "github");
  assert.equal(landing("?github=denied").notice.bad, true);
  assert.equal(landing("?auth_connected=1").tab, "sign-in");
  assert.equal(landing("?auth_error=social_cancelled").tab, "sign-in");
  // Text from the address never reaches the page.
  assert.doesNotMatch(landing("?auth_error=<b>hi</b>").notice.text, /hi/);
  assert.doesNotMatch(landing("?github=<b>hi</b>").notice.text, /hi/);
  assert.equal(landing("?checkout=success").tab, "plan");
  assert.equal(tabFromHash("#plan"), "plan");
  assert.equal(tabFromHash("#nothing"), null);
});

test("agent history reads as words and times read in full", () => {
  assert.equal(operationName("publish_task_to_github"), "Publish task to GitHub");
  assert.equal(operationName("record_uat_step"), "Record UAT step");
  const now = Date.parse("2026-12-23T12:00:00Z");
  assert.equal(ago("2026-12-23T11:59:30Z", now), "just now");
  assert.equal(ago("2026-12-23T10:59:00Z", now), "1 hour ago");
  assert.equal(ago("2026-12-19T12:00:00Z", now), "4 days ago");
});

const GB = 1024 ** 3;
const caps = (members, teams, storage, file) => ({
  members,
  teams,
  storage_bytes: storage,
  file_bytes: file,
});
const free = caps(3, 1, GB, 25 * 1024 ** 2);
const billing = {
  plan: "free",
  billing_configured: true,
  period_end: null,
  caps: free,
  plans: { free, starter: caps(8, 3, 10 * GB, 100 * 1024 ** 2) },
};

test("the plan tab takes its numbers from the server and sells no logo", () => {
  assert.equal(planNote(billing), "No card needed");
  assert.equal(isUnlimited(billing), false);
  assert.equal(
    isUnlimited({ ...billing, billing_configured: false, caps: caps(null, null, null, null) }),
    true
  );
  const rows = planRows(billing.plans, "starter");
  assert.deepEqual(rows[0], ["People", "3 per workspace", "8 in total"]);
  assert.deepEqual(rows[2], ["Storage", "1 GB", "10 GB"]);
  assert.doesNotMatch(JSON.stringify(rows), /logo/i);
  assert.deepEqual(planRows({}, "starter"), []);
  assert.equal(capBytes(0), "0 MB");
  assert.equal(capBytes(18.4 * GB), "18.4 GB");
});

test("only plans with a price can be picked, and the pick stays buyable", () => {
  const starter = { plan: "starter", interval: "monthly" };
  assert.deepEqual(planChoices(undefined), [starter]);
  assert.deepEqual(planChoices({}), []);
  const off = { monthly: false, yearly: false };
  const all = planChoices({
    starter: { monthly: true, yearly: true },
    pro: { monthly: true, yearly: false },
    ultra: { monthly: true, yearly: true },
  });
  assert.equal(all.length, 3);
  const yearly = pickChoice(all, starter, { interval: "yearly" });
  assert.equal(priceText(yearly), "$40 a year");
  const pro = pickChoice(all, yearly, { plan: "pro" });
  assert.equal(priceText(pro), "$15 a month"); // Pro has no yearly price here
  assert.deepEqual(pickChoice(all, pro, { interval: "yearly" }), yearly);
  assert.deepEqual(planChoices({ starter: off, pro: off }), []);
});

test("Pro shows what the server gives it, including repositories and websites", () => {
  const plans = {
    free: { ...free, github_repositories: 3, support_sites: 0 },
    starter: { ...billing.plans.starter, github_repositories: 3, support_sites: 1 },
    pro: { ...caps(25, 10, 50 * GB, 250 * 1024 ** 2), github_repositories: 10, support_sites: 3 },
  };
  const pro = planRows(plans, "pro");
  assert.deepEqual(pro[0], ["People", "3 per workspace", "25 in total"]);
  assert(pro.some((row) => row.join() === "Active GitHub repositories,3,10"));
  assert(pro.some((row) => row.join() === "Websites with a support form,Not included,3"));
  const starter = planRows(plans, "starter");
  assert(starter.some((row) => row.join() === "Websites with a support form,Not included,1"));
});

test("a failed payment shows the date first, then that the Free limits apply", () => {
  const until = "2026-12-30T12:00:00.000Z";
  assert.match(paymentNote("starter", until), /^Starter stays on until .*30/);
  assert.match(paymentNote("free", until), /Free limits now, and nothing was deleted/);
  assert.doesNotMatch(paymentNote("free", until), /until/);
  assert.equal(planNote({ ...billing, grace_until: until }), null);
});

test("a plan picked on the pricing page survives sign-up and opens the plan tab", () => {
  const pick = { plan: "pro", interval: "yearly" };
  const from = new URL(signupToStart(pick), "https://mokara.invalid").searchParams.get("from");
  assert.equal(from, "/settings?start=pro-yearly");
  assert.equal(authReturnPath(from), from);
  assert.deepEqual(startChoice(from), pick);
  assert.deepEqual(landing(startPath(pick).slice("/settings".length)), {
    tab: "plan",
    notice: null,
    start: pick,
  });
  for (const bad of [null, "", "/settings", "?start=ultra-monthly", "?start=pro-weekly"])
    assert.equal(startChoice(bad), null);
});

test("the plan tab says when the free month ends and what comes next", () => {
  const paying = {
    ...billing,
    plan: "starter",
    period_end: "2027-01-26T12:00:00.000Z",
    billing_interval: "monthly",
  };
  assert.match(planNote({ ...paying, trial: "active" }), /^Free until .*26.*, then \$4 a month$/);
  assert.match(planNote({ ...paying, trial: "canceled" }), /^Free until .*won’t be charged/);
  assert.match(planNote({ ...paying, trial: null }), /^Renews on/);
  assert.match(planNote({ ...paying, trial: null, ends_at: null }), /^Renews on/);
  assert.match(
    planNote({ ...paying, trial: null, ends_at: paying.period_end }),
    /^Ends on .*26.*won’t be charged again/
  );
});

test("the Plan tab and the pricing page say the same about every plan", () => {
  const words = (value) => (value === true ? "Included" : value === false ? "Not included" : value);
  const plans = Object.fromEntries(PLAN_CARDS.map(({ id }) => [id, planCaps(id)]));
  const table = new Map(COMPARISON[0].rows);
  PLAN_CARDS.forEach(({ id, capacity }, index) => {
    if (id === "free") return;
    for (const [label, free, paid] of planRows(plans, id)) {
      assert.equal(free, words(table.get(label)[0]), label);
      assert.equal(paid, words(table.get(label)[index]), label);
      const card = capacity.find((row) => row[0] === label);
      if (card) assert.equal(paid, card[1], label);
    }
  });
});
