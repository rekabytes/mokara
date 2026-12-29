import { test, beforeEach, after } from "node:test";
import assert from "node:assert/strict";
import { lstat, mkdir, mkdtemp, readFile, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

// The module reads the home directory once, so point it at a throwaway one first.
const home = await mkdtemp(join(tmpdir(), "mokara-rules-"));
process.env.HOME = home;
process.env.USERPROFILE = home;
delete process.env.CODEX_HOME;
delete process.env.XDG_CONFIG_HOME;
delete process.env.CLAUDE_CONFIG_DIR;
delete process.env.PI_CODING_AGENT_DIR;
const { DEFAULT_RULE } = await import("@mokara/shared/agents");
const { addRule, removeRule, rulesPath, setRule } = await import("../src/rules.ts");

const at = (...parts) => join(home, ...parts);
async function put(path, text) {
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, text);
}
const count = (text) => text.split(DEFAULT_RULE).length - 1;

beforeEach(async () => {
  await rm(home, { recursive: true, force: true });
  await mkdir(home, { recursive: true });
});
after(() => rm(home, { recursive: true, force: true }));

test("adds the rule once and leaves the user's own rules alone", async () => {
  const path = at(".claude", "CLAUDE.md");
  await put(path, "# Mine\n\n- Be brief\n");
  assert.equal((await setRule("claude-code", true)).status, "added");
  const text = await readFile(path, "utf8");
  assert.ok(text.startsWith("# Mine\n\n- Be brief\n\n<!-- mokara:start"));
  assert.equal((await setRule("claude-code", true)).status, "unchanged");
  assert.equal(await readFile(path, "utf8"), text);
  assert.equal((await setRule("claude-code", false)).status, "removed");
  assert.equal(await readFile(path, "utf8"), "# Mine\n\n- Be brief\n");
  assert.equal((await setRule("claude-code", false)).status, "unchanged");
});

test("updates an older rule in place", () => {
  const old = "before\n\n<!-- mokara:start (old) -->\nold rule\n<!-- mokara:end -->\n\nafter\n";
  const next = addRule(old, "file");
  assert.ok(!next.includes("old rule"));
  assert.equal(count(next), 1);
  assert.ok(next.startsWith("before\n\n") && next.endsWith("\n\nafter\n"));
  assert.equal(removeRule(next, "file"), "before\n\nafter\n");
});

test("keeps Windows line endings", () => {
  const next = addRule("a\r\nb\r\n", "file");
  assert.ok(!/[^\r]\n/.test(next));
  assert.equal(removeRule(next, "file"), "a\r\nb\r\n");
});

test("turning it off when no file exists creates nothing", async () => {
  assert.equal((await setRule("gemini", false)).status, "unchanged");
  await assert.rejects(readFile(at(".gemini", "GEMINI.md")));
});

test("writes through a symlink and keeps one copy in a shared file", async () => {
  const shared = at(".claude", "CLAUDE.md");
  const link = at(".config", "opencode", "AGENTS.md");
  await put(shared, "shared\n");
  await mkdir(dirname(link), { recursive: true });
  await symlink(shared, link);
  await setRule("claude-code", true);
  assert.equal((await setRule("opencode", true)).status, "unchanged");
  await setRule("claude-code", false);
  assert.equal((await setRule("opencode", true)).status, "added");
  assert.ok((await lstat(link)).isSymbolicLink());
  assert.equal(count(await readFile(shared, "utf8")), 1);
});

test("never creates an OpenCode file that would hide Claude Code's rules", async () => {
  assert.equal(await rulesPath("opencode"), at(".config", "opencode", "AGENTS.md"));
  await put(at(".claude", "CLAUDE.md"), "mine\n");
  assert.equal(await rulesPath("opencode"), at(".claude", "CLAUDE.md"));
  await put(at(".config", "opencode", "AGENTS.md"), "own\n");
  assert.equal(await rulesPath("opencode"), at(".config", "opencode", "AGENTS.md"));
});

test("uses the Codex override only when it has content", async () => {
  const override = at(".codex", "AGENTS.override.md");
  await put(override, "\n");
  assert.equal(await rulesPath("codex"), at(".codex", "AGENTS.md"));
  await put(override, "temporary\n");
  assert.equal(await rulesPath("codex"), override);
});

test("refuses a damaged block and does not change the file", async () => {
  const path = at(".gemini", "GEMINI.md");
  const text = "<!-- mokara:start -->\nno end\n\nmy own rules\n";
  await put(path, text);
  for (const on of [true, false]) {
    const result = await setRule("gemini", on);
    assert.equal(result.status, "failed");
    assert.match(result.detail, /damaged Mokara block/);
  }
  assert.equal(await readFile(path, "utf8"), text);
});

test("leaves Grok Build and old Windsurf to the user, and adds the rule for Devin", async () => {
  assert.equal((await setRule("cursor", true)).status, "manual");
  await mkdir(at(".codeium", "windsurf"), { recursive: true });
  assert.equal((await setRule("windsurf", true)).status, "manual");
  await mkdir(at(".config", "devin"), { recursive: true });
  assert.equal((await setRule("windsurf", true)).status, "added");
  assert.equal(count(await readFile(at(".config", "devin", "AGENTS.md"), "utf8")), 1);
});
