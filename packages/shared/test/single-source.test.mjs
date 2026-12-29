// Fails when a fact from packages/shared is written a second time somewhere else.
// docs/development/single-source.md explains each rule and what to do instead.
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { extname, join, relative, resolve } from "node:path";
import { test } from "node:test";
import { MCP_SCOPES } from "../src/agent-access.ts";
import { SETUP_AGENTS } from "../src/agents.ts";
import { ERROR_RULES } from "../src/errors.ts";
import * as options from "../src/options.ts";
import { BILLING_INTERVALS, PAID_PLANS, PLAN_IDS, PLANS, TRIAL_STATES } from "../src/plans.ts";

const packages = resolve(import.meta.dirname, "../..");
const read = (path) => readFileSync(join(packages, path), "utf8");
const walk = (folder, kinds) =>
  readdirSync(join(packages, folder), { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && kinds.includes(extname(entry.name)))
    .map((entry) => relative(packages, join(entry.parentPath, entry.name)));

/** Pictures of the product with made-up content, and what old releases said. */
const EXAMPLES = [
  /changelog/,
  /^frontend\/app\/Home\w+\.tsx$/,
  /^frontend\/app\/\(marketing\)\/product\/(page|product-data|TourPages|ProductSupport|TourTasks)\./,
];
/** The policies are legal text: a person changes the words, not a number in the code. */
const LEGAL = /^frontend\/app\/\(legal\)\//;

const sources = [
  "backend/src",
  "admin/src",
  "cli/src",
  "frontend/app",
  "frontend/components",
  "frontend/hooks",
  "frontend/lib",
]
  .flatMap((folder) => walk(folder, [".ts", ".tsx", ".mjs"]))
  .filter((path) => !EXAMPLES.some((example) => example.test(path)) && !LEGAL.test(path))
  .map((path) => ({
    path,
    // Comments may explain; line numbers stay right because newlines stay.
    text: read(path)
      .replace(/\/\*[\s\S]*?\*\//g, (comment) => comment.replace(/[^\n]/g, ""))
      .replace(/(^|\s)\/\/.*$/gm, "$1"),
  }));

function find(pattern, isWrong = () => true) {
  return sources.flatMap(({ path, text }) =>
    [...text.matchAll(pattern)]
      .filter((match) => isWrong(match, path))
      .map((match) => `${path}:${text.slice(0, match.index).split("\n").length} ${match[0].trim()}`)
  );
}

const lists = Object.entries({
  ...options,
  PLAN_IDS,
  PAID_PLANS,
  BILLING_INTERVALS,
  TRIAL_STATES,
  MCP_SCOPES,
})
  .filter(([, values]) => Array.isArray(values))
  .map(([name, values]) => [name, [...values].sort().join()]);

test("fixed choices are listed only in the shared source", () => {
  const strings = (text) =>
    [...text.matchAll(/"([^"\n]*)"/g)]
      .map((match) => match[1])
      .sort()
      .join();
  const repeated = (match) => lists.some(([, values]) => values === strings(match[0]));
  assert.deepEqual(find(/\[\s*"[^"\n]*"(?:\s*,\s*"[^"\n]*")+\s*,?\s*\]/g, repeated), []);
  assert.deepEqual(find(/"[^"\n]*"(?:\s*\|\s*"[^"\n]*")+/g, repeated), []);
});

test("plans are named, priced and compared only through the shared source", () => {
  const paid = PLANS.filter((plan) => plan.monthlyUsd > 0);
  const names = new RegExp(`(?<!-)\\b(?:${paid.map((plan) => plan.name).join("|")})\\b(?!-)`, "g");
  assert.deepEqual(find(names), []);
  const ids = new RegExp(`(?:"(?:${paid.map((plan) => plan.id).join("|")})"[^\\n]{0,40}){2,}`, "g");
  assert.deepEqual(find(ids), []);
  // "$0" is what a free month costs today, whatever the plans cost.
  assert.deepEqual(
    find(/\$[1-9]\d*(?:\.\d+)?\b/g, (match) => !/^\$[12]$/.test(match[0])),
    []
  );
  assert.deepEqual(find(/\b\d+ (?:month|months|days) free\b/g), []);
});

test("what starting a paid plan costs is told only in plan-offer.ts", () => {
  const told =
    /\b(?:free (?:for a )?month|months? free|days free|\$0 today|for a year|pay yearly|(?:a|per) year\b(?! each)|instead of \$)/gi;
  assert.deepEqual(find(told), []);
  // The Terms are left out of the other checks, but they make the same promise.
  const terms = read("frontend/app/(legal)/terms-of-use/sections.tsx");
  assert.match(terms, /\.\.\.TERMS_OFFER/);
  assert.doesNotMatch(terms, /days free|months free/);
});

test("dates, times and counted words are written only by format.ts", () => {
  // A date key for the charts, the browser's own time zone, and the admin console's script,
  // which is sent as text and cannot import.
  const keys =
    /^backend\/src\/routes\/analytics\.ts$|^frontend\/lib\/api\.ts$|^admin\/src\/assets\.ts$/;
  assert.deepEqual(
    find(
      /toLocale(?:Date|Time)?String\(|Intl\.(?:DateTime|RelativeTime)Format/g,
      (_, path) => !keys.test(path)
    ),
    []
  );
  assert.deepEqual(find(/(?:minute|hour|day)s? ago\b|\}[mhd] ago/g), []);
  assert.deepEqual(find(/=== -?1\s*\? (?:"" : "s"|"([a-z]+)" : "\1s")/g), []);
});

test("a task status has one name", () => {
  assert.deepEqual(find(/"(?:To do|Todo|Not started|Canceled|Cancelled)"/g), []);
});

test("the policies take their days from the shared source", () => {
  for (const page of ["privacy-policy", "cookie-policy", "terms-of-use"]) {
    const text = read(`frontend/app/(legal)/${page}/sections.tsx`);
    assert.doesNotMatch(
      text,
      /\b\d+ days (?:in the trash|from issue|so you can)|works for \d+ days/,
      page
    );
  }
});

test("limits are numbers only in the shared source", () => {
  // Request bodies and answers of our own, not something people are told about.
  const internal =
    /^(?:admin|backend)\/src\/(?:assets|mcp|routes|lib\/(?:upload-body|github-sync-rules))/;
  assert.deepEqual(
    find(/(?:max|min)Length=\{\d{2,}\}/g, (_, path) => !/DeviceScreen/.test(path)),
    []
  );
  assert.deepEqual(
    find(
      /\b[1-9]\d* ?(?:KB|KiB|MB|MiB|GB|GiB)\b|\b1024\b/g,
      (match, path) => !internal.test(path) || /MB|GB/.test(match[0])
    ),
    []
  );
});

test("every error code people can meet has words in the shared source", () => {
  assert.deepEqual(
    find(
      /\berror: "([a-z][a-z0-9_]+)"/g,
      (match) => !Object.hasOwn(ERROR_RULES, match[1]) && match[1] !== "unknown"
    ),
    []
  );
});

test("the database allows every choice, so a new one never fails to save", () => {
  const sql = walk("db/prisma/migrations", [".sql"]).sort().map(read).join("\n");
  // The last rule written for a column is the one in force.
  const allowed = (rule) => {
    const found = [...sql.matchAll(rule)].at(-1);
    assert.ok(found, String(rule));
    return [...found[1].matchAll(/'([^']+)'/g)].map((match) => match[1]).sort();
  };
  const rules = [
    [PLAN_IDS, /CHECK \("plan" IN \(([^)]+)\)/g],
    [PLAN_IDS, /"plan_override" IN \(([^)]+)\)/g],
    [PLAN_IDS.filter((id) => id !== "free"), /"from_plan" IN \(([^)]+)\)/g],
    [PLAN_IDS.filter((id) => id !== "free"), /"to_plan" IN \(([^)]+)\)/g],
    [options.TASK_STATUSES, /CHECK \("?status"? IN \(('todo'[^)]+)\)/g],
    [options.PRIORITIES, /CHECK ?\("?priority"? IN \(([^)]+)\)/g],
    [options.TICKET_STATUSES, /CHECK ?\(status IN \(('open'[^)]+)\)/g],
    [options.TOUR_STATES, /"tour_state" IN \(([^)]+)\)/g],
    [options.SOCIAL_PROVIDERS, /CHECK \("provider" IN \(([^)]+)\)/g],
    [options.SCOPES, /CHECK \(scope IN \(([^)]+)\)/g],
    [options.KPI_MEASUREMENTS, /CHECK \(measurement IN \(([^)]+)\)/g],
    [options.UAT_ENVIRONMENTS, /CHECK \(environment IN \(([^)]+)\)/g],
    [options.UAT_RUN_STATUSES, /CHECK \(status IN \(('running','passed'[^)]+)\)/g],
    [options.UAT_STEP_STATUSES, /CHECK \(status IN \(('passed'[^)]+)\)/g],
    [MCP_SCOPES, /mcp_connections_scopes_check"? CHECK\s*\([\s\S]*?scopes <@ ARRAY\[([^\]]+)\]/g],
  ];
  for (const [values, rule] of rules) assert.deepEqual(allowed(rule), [...values].sort());
});

test("agents and their folders are listed only in agents.ts, and setup uses nobody else's installer", () => {
  const facts = SETUP_AGENTS.flatMap(({ settings, rules, skills }) => [settings, rules, skills])
    .filter((path) => path?.startsWith("~/"))
    // A guide may name the file in a sentence about one agent; code may not.
    .map((path) => path.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  assert.deepEqual(find(new RegExp(`"(?:${facts.join("|")})"`, "g")), []);
  assert.deepEqual(find(/(?:npx|npm|pnpm|bunx)[\w ./-]*(?:skills@|\bmokara@|install -g)/g), []);
});

test("the agent guide lists the tools the server has", () => {
  const guide = read("frontend/lib/mcp-tools.ts");
  const documented = [...guide.matchAll(/^\s*\[?\s*"([a-z]+(?:_[a-z]+)+)",/gm)].map(
    (match) => match[1]
  );
  assert.ok(documented.length > 50, `only found ${documented.length}`);
  // Tools are added through a few small helpers: whatever adds a listed tool.
  const calls = walk("backend/src/mcp", [".ts"]).flatMap((path) =>
    [...read(path).matchAll(/\b(\w+)\(\s*"([a-z]+(?:_[a-z]+)+)",/g)].map((match) => match.slice(1))
  );
  // followUp names a step inside a tool, not a tool.
  const helpers = new Set(calls.filter(([, name]) => documented.includes(name)).map(([by]) => by));
  helpers.delete("followUp");
  const added = new Set(calls.filter(([by]) => helpers.has(by)).map(([, name]) => name));
  // Older names keep working but are no longer shown.
  for (const hidden of ["get_task_details", "flag_task"]) added.delete(hidden);
  assert.deepEqual([...added].sort(), [...documented].sort());
});
