import { test, beforeEach, after } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

// The modules read the home directory once, so point it at a throwaway one first.
const home = await mkdtemp(join(tmpdir(), "mokara-agents-"));
process.env.HOME = home;
process.env.USERPROFILE = home;
process.env.PATH = "";
delete process.env.CODEX_HOME;
delete process.env.XDG_CONFIG_HOME;
delete process.env.CLAUDE_CONFIG_DIR;
delete process.env.PI_CODING_AGENT_DIR;
const { DEFAULT_RULE, SETUP_AGENTS, setupPackagePath } = await import("@mokara/shared/agents");
const { AGENTS, detectAgents } = await import("../src/agents.ts");
const { setRule } = await import("../src/rules.ts");
const { fromHome } = await import("../src/files.ts");
const { installSkill } = await import("../src/skills.ts");

const at = (...parts) => join(home, ...parts);
const token = `mk_mcp_${"a".repeat(43)}`;
const server = "https://mokara.example.invalid/api/mcp";
async function put(path, text) {
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, text);
}
const found = async () => (await detectAgents()).map((agent) => agent.id);
const antigravity = AGENTS.find((agent) => agent.id === "antigravity");

beforeEach(async () => {
  await rm(home, { recursive: true, force: true });
  await mkdir(home, { recursive: true });
});
after(() => rm(home, { recursive: true, force: true }));

test("every agent in the shared list can be set up", () => {
  assert.deepEqual(
    AGENTS.map(({ id, name }) => ({ id, name })),
    SETUP_AGENTS.map(({ id, name }) => ({ id, name }))
  );
});

test("tells Antigravity and Gemini CLI apart in the folder they share", async () => {
  assert.deepEqual(await found(), []);
  await mkdir(at(".gemini"));
  assert.deepEqual(await found(), []);
  for (const folder of ["antigravity", "antigravity-ide", "antigravity-cli"]) {
    await mkdir(at(".gemini", folder));
    assert.deepEqual(await found(), ["antigravity"], folder);
    await rm(at(".gemini", folder), { recursive: true });
  }
  await put(at(".gemini", "settings.json"), "{}");
  assert.deepEqual(await found(), ["gemini"]);
  await mkdir(at(".gemini", "antigravity"));
  assert.deepEqual(await found(), ["gemini", "antigravity"]);
});

test("connects Antigravity and keeps its other servers", async () => {
  const path = at(".gemini", "config", "mcp_config.json");
  await put(path, JSON.stringify({ mcpServers: { other: { command: "mine" } }, keep: 1 }));
  await antigravity.write(server, token);
  assert.deepEqual(JSON.parse(await readFile(path, "utf8")), {
    mcpServers: {
      other: { command: "mine" },
      mokara: { serverUrl: server, headers: { Authorization: `Bearer ${token}` } },
    },
    keep: 1,
  });
  assert.equal(await antigravity.currentToken(), token);
});

test("connects Antigravity when its settings file is missing or empty", async () => {
  const path = at(".gemini", "config", "mcp_config.json");
  await antigravity.write(server, token);
  assert.equal(await antigravity.currentToken(), token);
  await put(path, "");
  await antigravity.write(server, token);
  assert.equal(await antigravity.currentToken(), token);
});

test("connects Devin in its new folder and clears the old Windsurf entry", async () => {
  const devin = AGENTS.find((agent) => agent.id === "windsurf");
  const old = at(".codeium", "windsurf", "mcp_config.json");
  const now = at(".config", "devin", "mcp_config.json");
  const servers = async (path) => JSON.parse(await readFile(path, "utf8")).mcpServers;
  const headers = { Authorization: `Bearer ${token}` };
  // Only a Windsurf from before the rename: it reads nothing but the old file.
  await put(old, JSON.stringify({ mcpServers: { other: { command: "mine" } } }));
  assert.deepEqual(await found(), ["windsurf"]);
  assert.equal(devin.target, old);
  await devin.write(server, token);
  assert.deepEqual((await servers(old)).mokara, { serverUrl: server, headers });
  // After the update, the old token is found for replacement and the entry moves.
  await mkdir(dirname(now), { recursive: true });
  assert.equal(devin.target, now);
  assert.equal(await devin.currentToken(), token);
  await devin.write(server, token);
  assert.deepEqual(await servers(now), { mokara: { url: server, headers } });
  assert.deepEqual(await servers(old), { other: { command: "mine" } });
});

test("finds Grok Build by either folder", async () => {
  for (const folder of [".cursor", ".grok"]) {
    await mkdir(at(folder));
    assert.deepEqual(await found(), ["cursor"], folder);
    await rm(at(folder), { recursive: true });
  }
});

test("follows folders people have moved", (t) => {
  t.after(() => {
    for (const name of ["CLAUDE_CONFIG_DIR", "CODEX_HOME", "PI_CODING_AGENT_DIR"])
      delete process.env[name];
    delete process.env.XDG_CONFIG_HOME;
  });
  assert.equal(fromHome("~/.claude.json"), at(".claude.json"));
  process.env.CLAUDE_CONFIG_DIR = at("c");
  process.env.CODEX_HOME = at("x");
  process.env.PI_CODING_AGENT_DIR = at("p");
  process.env.XDG_CONFIG_HOME = at("g");
  assert.equal(fromHome("~/.claude.json"), at("c", ".claude.json"));
  assert.equal(fromHome("~/.claude/skills"), at("c", "skills"));
  assert.equal(fromHome("~/.codex/config.toml"), at("x", "config.toml"));
  assert.equal(fromHome("~/.pi/agent/mcp.json"), at("p", "mcp.json"));
  assert.equal(fromHome("~/.config/opencode/AGENTS.md"), at("g", "opencode", "AGENTS.md"));
  assert.equal(fromHome("~/.agents/skills"), at(".agents", "skills"));
});

test("adds the rule once for two agents that share a rules file", async () => {
  assert.equal((await setRule("gemini", true)).status, "added");
  assert.equal((await setRule("antigravity", true)).status, "unchanged");
  const text = await readFile(at(".gemini", "GEMINI.md"), "utf8");
  assert.equal(text.split(DEFAULT_RULE).length, 2);
});

test("saves the skill from the Mokara site for each agent", async (t) => {
  const skill = "---\nname: mokara\n---\n\n# Mokara\n";
  let answer = () => new Response(skill);
  const fetch = t.mock.method(globalThis, "fetch", async () => answer());
  const files = await installSkill("https://mokara.example.invalid", "mokara", [
    "claude-code",
    "codex",
    "pi",
    "antigravity",
  ]);
  assert.equal(
    fetch.mock.calls[0].arguments[0],
    "https://mokara.example.invalid/skills/mokara/SKILL.md"
  );
  assert.deepEqual(files, [
    at(".claude", "skills", "mokara", "SKILL.md"),
    at(".agents", "skills", "mokara", "SKILL.md"),
    at(".gemini", "config", "skills", "mokara", "SKILL.md"),
  ]);
  for (const file of files) assert.equal(await readFile(file, "utf8"), skill);
  // A failed download or another page leaves the installed copy alone.
  for (answer of [
    () => new Response("no", { status: 404 }),
    () => new Response("<!doctype html>Sign in"),
    () => Promise.reject(new Error("offline")),
  ])
    assert.equal(await installSkill("https://mokara.example.invalid", "mokara", ["codex"]), null);
  assert.equal(await readFile(files[1], "utf8"), skill);
});

test("the packed command runs on its own, with the release version", async () => {
  const root = join(import.meta.dirname, "../../..");
  const { version } = JSON.parse(await readFile(join(root, "package.json"), "utf8"));
  const env = { ...process.env, PATH: `${dirname(process.execPath)}:/usr/bin:/bin` };
  execFileSync(process.execPath, [join(root, "packages/cli/scripts/pack.mjs"), home], { env });
  const file = at(setupPackagePath(version));
  execFileSync("tar", ["xzf", file, "-C", home], { env });
  assert.deepEqual((await readdir(at("package"))).sort(), ["dist", "package.json"]);
  const run = (...args) =>
    execFileSync(process.execPath, [at("package/dist/index.js"), ...args], {
      env,
      encoding: "utf8",
    });
  assert.equal(run("--version").trim(), version);
  // Nothing named "mokara" is installed, so help and errors never tell anyone to run it bare.
  assert.ok(
    run("--help").includes(`npx -y https://<your-mokara-site>${setupPackagePath(version)}`)
  );
  await mkdir(at(".gemini", "antigravity"), { recursive: true });
  const plan = JSON.parse(run("setup", "plan", "--server", server, "--json"));
  assert.deepEqual(
    plan.agents.map((agent) => agent.id),
    ["antigravity"]
  );
});
