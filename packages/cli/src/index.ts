#!/usr/bin/env node
import { spawn } from "node:child_process";
import { rm } from "node:fs/promises";
import { homedir, hostname, platform } from "node:os";
import { join } from "node:path";
import { createInterface } from "node:readline/promises";
import { parseArgs } from "node:util";
import { matchingPreset, MCP_PERMISSIONS } from "@mokara/shared/agent-access";
import { DEFAULT_RULE, MOKARA_SKILLS, setupPackagePath } from "@mokara/shared/agents";
import { AGENTS, detectAgents, type Agent } from "./agents.js";
import {
  SetupError,
  claimDevice,
  hashToken,
  parseServer,
  startDevice,
  verifyToken,
} from "./api.js";
import { ConfigError, isObject, readText, writeAtomic } from "./files.js";
import { rulesPath, setRule, type RuleResult } from "./rules.js";
import { installSkill } from "./skills.js";
import { VERSION } from "./version.js";

const PENDING_PATH = join(homedir(), ".mokara", "pending.json");
/** This command as someone can run it: nothing named "mokara" is installed. */
const commandFrom = (origin: string) => `npx -y ${origin}${setupPackagePath(VERSION)}`;
const HELP = `Mokara setup: connect your coding agents to Mokara with one browser approval.

Run it from your Mokara site, where "mokara" below stands for:
  ${commandFrom("https://<your-mokara-site>")}

Usage:
  mokara setup plan   --server <mcp-url> [--agents a,b] [--default on|off] [--json]
  mokara setup start  --server <mcp-url> [--agents a,b] [--default on|off] [--no-open] [--json]
  mokara setup finish [--wait <seconds>] [--json]
  mokara setup        --server <mcp-url>      (interactive, in a terminal)
  mokara skill <name> --server <mcp-url> [--agents a,b]

plan    Lists the agents found on this computer and what setup will change. Writes nothing.
start   Starts sign-in. Prints a link and a code for the user to approve in the browser.
finish  Waits for approval, then adds Mokara to each agent and installs the Mokara skill.
skill   Installs or updates one skill: ${MOKARA_SKILLS.join(" or ")}.

--default on   Adds a short rule to each agent's global rules file, so it uses Mokara for
               task work unless you name another tool. This is the default.
--default off  Leaves the rule out, and removes it if an earlier setup added it.

Agents: ${AGENTS.map((agent) => agent.id).join(", ")}
Exit codes: 0 done, 1 error, 2 still waiting for approval, 3 declined, 4 link expired.`;

type Options = {
  server?: string;
  agents?: string;
  /** Whether agents should use Mokara for task work by default. */
  useByDefault: boolean;
  json: boolean;
  open: boolean;
  wait: number;
};

let jsonMode = false;
function say(text: string) {
  if (!jsonMode) process.stdout.write(`${text}\n`);
}
function emit(value: Record<string, unknown>) {
  if (jsonMode) process.stdout.write(`${JSON.stringify(value, null, 2)}\n`);
}

function machineName() {
  const name = hostname()
    .replace(/\.local$/i, "")
    .trim();
  return (name || "this computer").slice(0, 36);
}

async function chooseAgents(filter: string | undefined) {
  const found = await detectAgents();
  if (!filter) return found;
  const wanted = filter
    .split(",")
    .map((id) => id.trim())
    .filter(Boolean);
  const unknown = wanted.filter((id) => !AGENTS.some((agent) => agent.id === id));
  if (unknown.length)
    throw new SetupError(
      `Unknown agent: ${unknown.join(", ")}. Choose from ${AGENTS.map((a) => a.id).join(", ")}.`
    );
  return AGENTS.filter((agent) => wanted.includes(agent.id));
}

function describe(agents: Agent[]) {
  return agents.map((agent) => ({ id: agent.id, name: agent.name, config: agent.target }));
}

async function plan(options: Options) {
  const { server } = parseServer(options.server);
  const agents = await chooseAgents(options.agents);
  const rules = await Promise.all(
    agents.map(async (agent) => ({ agent, path: await rulesPath(agent.id) }))
  );
  emit({
    server,
    machine: machineName(),
    agents: describe(agents).map((row, index) => ({
      ...row,
      rules_file: rules[index]?.path ?? null,
    })),
    use_by_default: options.useByDefault,
    default_rule: DEFAULT_RULE,
  });
  if (!agents.length) {
    say("No supported coding agents were found on this computer.");
    say(`Supported: ${AGENTS.map((agent) => agent.name).join(", ")}.`);
    return agents;
  }
  say(`Mokara setup will connect ${agents.length} agent(s) on "${machineName()}":`);
  for (const agent of agents) say(`  - ${agent.name} (${agent.id}): ${agent.target}`);
  say("");
  say("For each agent it adds a Mokara MCP server with its own access token and installs");
  say("the Mokara skill. Other servers and settings are left as they are.");
  say("Tokens are written straight to these files and never printed.");
  say("");
  if (!options.useByDefault) {
    say("The rule to use Mokara by default is off. If an earlier setup added it, it is removed.");
    return agents;
  }
  say("It also adds this rule, so agents use Mokara for task work by default:");
  say(`  ${DEFAULT_RULE}`);
  for (const path of new Set(rules.flatMap((row) => row.path ?? []))) say(`  - ${path}`);
  const manual = rules.filter((row) => !row.path).map((row) => row.agent.name);
  if (manual.length) say(`  - ${manual.join(", ")}: add it by hand in the agent's own settings`);
  say("To leave the rule out, add --default off.");
  return agents;
}

type Pending = {
  server: string;
  device_code: string;
  user_code: string;
  link: string;
  agents: string[];
  use_by_default: boolean;
  expires_at: number;
  interval: number;
};
async function readPending(): Promise<Pending> {
  const text = await readText(PENDING_PATH);
  let value: unknown = null;
  try {
    value = text ? JSON.parse(text) : null;
  } catch {
    value = null;
  }
  if (
    !isObject(value) ||
    typeof value.server !== "string" ||
    typeof value.device_code !== "string" ||
    typeof value.user_code !== "string" ||
    typeof value.link !== "string" ||
    !Array.isArray(value.agents) ||
    typeof value.expires_at !== "number" ||
    typeof value.interval !== "number"
  )
    throw new SetupError("No setup is in progress. Run the start step first.");
  return {
    server: value.server,
    device_code: value.device_code,
    user_code: value.user_code,
    link: value.link,
    agents: value.agents.filter((id): id is string => typeof id === "string"),
    use_by_default: value.use_by_default !== false,
    expires_at: value.expires_at,
    interval: value.interval,
  };
}

function openBrowser(url: string) {
  const command = platform() === "darwin" ? "open" : platform() === "win32" ? "cmd" : "xdg-open";
  const args = platform() === "win32" ? ["/c", "start", "", url] : [url];
  try {
    const child = spawn(command, args, { detached: true, stdio: "ignore" });
    child.on("error", () => undefined);
    child.unref();
  } catch {
    // The link is printed as well; a headless machine simply skips this.
  }
}

async function start(options: Options) {
  const { server, api, origin } = parseServer(options.server);
  const finishCommand = `${commandFrom(origin)} setup finish`;
  const agents = await chooseAgents(options.agents);
  if (!agents.length)
    throw new SetupError(
      `No supported coding agents were found. Supported: ${AGENTS.map((a) => a.name).join(", ")}.`
    );
  const device = await startDevice(
    api,
    machineName(),
    agents.map((agent) => ({ id: agent.id, name: agent.name }))
  );
  const pending: Pending = {
    server,
    device_code: device.device_code,
    user_code: device.user_code,
    link: device.verification_uri_complete,
    agents: agents.map((agent) => agent.id),
    use_by_default: options.useByDefault,
    expires_at: Date.now() + device.expires_in * 1000,
    interval: device.interval,
  };
  await writeAtomic(PENDING_PATH, `${JSON.stringify(pending, null, 2)}\n`);
  if (options.open) openBrowser(device.verification_uri_complete);
  const minutes = Math.round(device.expires_in / 60);
  emit({
    link: device.verification_uri_complete,
    code: device.user_code,
    expires_in: device.expires_in,
    agents: describe(agents),
    next: finishCommand,
  });
  say("Ask the user to open this link and approve:");
  say("");
  say(`  ${device.verification_uri_complete}`);
  say("");
  say(
    `The page shows the code ${device.user_code}. It must match. The link expires in ${minutes} minutes.`
  );
  say(`After the user approves, run: ${finishCommand}`);
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function sayRules(rules: { name: string; rule: RuleResult }[], on: boolean) {
  const names = (...statuses: RuleResult["status"][]) =>
    rules
      .filter((row) => statuses.includes(row.rule.status))
      .map((row) => row.name)
      .join(", ");
  if (on) {
    const set = names("added", "unchanged");
    if (set) say(`Mokara is now the default for task work in: ${set}.`);
    const manual = names("manual");
    if (manual) say(`To do the same in ${manual}, add this to its rules: ${DEFAULT_RULE}`);
  } else {
    const removed = names("removed");
    say(
      removed
        ? `Removed the rule to use Mokara by default from: ${removed}.`
        : "The rule to use Mokara by default is off."
    );
  }
  for (const { name, rule } of rules)
    if (rule.status === "failed")
      say(`Could not update the rules for ${name}: ${rule.detail ?? "unknown error"}`);
}

/** The access level the user chose, or each permission when it is not one of them. */
function accessName(scopes: string[]) {
  const granted = MCP_PERMISSIONS.filter(({ scope }) => scopes.includes(scope));
  return (
    matchingPreset(granted.map(({ scope }) => scope))?.title ??
    granted.map(({ short }) => short).join(", ")
  );
}

async function finish(options: Options) {
  const pending = await readPending();
  const { server, api, origin } = parseServer(pending.server);
  const agents = AGENTS.filter((agent) => pending.agents.includes(agent.id));
  // Tokens these agents hold now are revoked once the new ones are issued.
  const replace: string[] = [];
  for (const agent of agents) {
    const token = await agent.currentToken();
    if (token) replace.push(hashToken(token));
  }
  const deadline = Math.min(pending.expires_at, Date.now() + options.wait * 1000);
  let interval = pending.interval;
  // A declined or expired request can't be claimed again, so forget it.
  const claimOnce = async () => {
    try {
      return await claimDevice(api, pending.device_code, replace);
    } catch (error) {
      if (error instanceof SetupError && (error.exitCode === 3 || error.exitCode === 4))
        await rm(PENDING_PATH, { force: true });
      throw error;
    }
  };
  let claim = await claimOnce();
  while (claim.state !== "approved") {
    if (claim.state === "slow_down") interval += 5;
    if (Date.now() + interval * 1000 > deadline) {
      if (Date.now() >= pending.expires_at) {
        await rm(PENDING_PATH, { force: true });
        throw new SetupError("The sign-in link expired. Run Mokara setup again.", 4);
      }
      emit({ status: "waiting", link: pending.link, code: pending.user_code });
      say("Still waiting for approval in the browser.");
      say(`Link: ${pending.link}  (code ${pending.user_code})`);
      say(`Once the user has approved, run: ${commandFrom(origin)} setup finish`);
      process.exitCode = 2;
      return;
    }
    await sleep(interval * 1000);
    claim = await claimOnce();
  }
  await rm(PENDING_PATH, { force: true });

  const results: { id: string; name: string; status: "connected" | "failed"; detail?: string }[] =
    [];
  const written: { agent: Agent; token: string }[] = [];
  for (const agent of agents) {
    const issued = claim.connections.find((row) => row.agent === agent.id);
    if (!issued) {
      results.push({
        id: agent.id,
        name: agent.name,
        status: "failed",
        detail: "No token issued.",
      });
      continue;
    }
    try {
      await agent.write(server, issued.token);
      written.push({ agent, token: issued.token });
      results.push({ id: agent.id, name: agent.name, status: "connected" });
    } catch (error) {
      const detail =
        error instanceof ConfigError ? error.message : "Could not write the agent's settings.";
      results.push({ id: agent.id, name: agent.name, status: "failed", detail });
    }
  }
  // One at a time: two agents can share a rules file.
  const rules: { id: string; name: string; rule: RuleResult }[] = [];
  for (const { agent } of written)
    rules.push({
      id: agent.id,
      name: agent.name,
      rule: await setRule(agent.id, pending.use_by_default),
    });
  const skill = written.length
    ? await installSkill(
        origin,
        "mokara",
        written.map((row) => row.agent.id)
      )
    : null;
  const first = written[0];
  const check = first ? await verifyToken(server, first.token) : { ok: false as const };

  emit({
    status: results.some((row) => row.status === "connected") ? "done" : "failed",
    agents: results,
    scopes: claim.scopes,
    expires_at: claim.expiresAt,
    skill_installed: skill !== null,
    use_by_default: pending.use_by_default,
    rules: rules.map(({ id, name, rule }) => ({ id, name, ...rule })),
    verified: check.ok,
    workspaces: check.ok ? check.workspaces : null,
  });
  for (const row of results)
    say(
      row.status === "connected"
        ? `Connected ${row.name}.`
        : `Could not connect ${row.name}: ${row.detail ?? "unknown error"}`
    );
  say(
    skill
      ? "Installed the Mokara skill."
      : "The Mokara skill was not installed. The connection works without it. Run setup again to add it."
  );
  if (rules.length) sayRules(rules, pending.use_by_default);
  if (check.ok) {
    const names = check.workspaces;
    say(
      names && names.length
        ? `Checked the connection. Workspaces: ${names.join(", ")}.`
        : "Checked the connection: Mokara answered."
    );
  } else if (first)
    say("Setup wrote the settings, but the connection check did not get an answer.");
  say(
    `Access: ${accessName(claim.scopes)}. Connections expire on ${claim.expiresAt.slice(0, 10)}.`
  );
  say("Restart any of these agents that are open now so they load Mokara.");
  if (!written.length) process.exitCode = 1;
}

async function addSkill(name: string | undefined, options: Options) {
  const skill = MOKARA_SKILLS.find((known) => known === name);
  if (!skill) throw new SetupError(`Choose a skill: ${MOKARA_SKILLS.join(" or ")}.`);
  const { origin } = parseServer(options.server);
  const agents = await chooseAgents(options.agents);
  if (!agents.length) throw new SetupError("No supported coding agents were found.");
  const files = await installSkill(
    origin,
    skill,
    agents.map((agent) => agent.id)
  );
  if (!files) throw new SetupError(`Could not install ${skill} from ${origin}.`);
  emit({ status: "done", skill, agents: describe(agents), files });
  say(`Installed ${skill} for ${agents.map((agent) => agent.name).join(", ")}:`);
  for (const file of files) say(`  - ${file}`);
  say("Restart any of these agents that are open now so they load it.");
}

async function interactive(options: Options) {
  const agents = await plan(options);
  if (!agents.length) return;
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  const answer = (await rl.question("\nContinue? [Y/n] ")).trim().toLowerCase();
  rl.close();
  if (answer && answer !== "y" && answer !== "yes") {
    say("Stopped. Nothing was changed.");
    return;
  }
  await start(options);
  await finish({ ...options, wait: 600 });
}

async function main() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      server: { type: "string" },
      agents: { type: "string" },
      default: { type: "string", default: "on" },
      json: { type: "boolean", default: false },
      "no-open": { type: "boolean", default: false },
      wait: { type: "string", default: "120" },
      help: { type: "boolean", short: "h", default: false },
      version: { type: "boolean", short: "v", default: false },
    },
  });
  if (values.version) {
    process.stdout.write(`${VERSION}\n`);
    return;
  }
  const [command, step] = positionals;
  if (values.help || (command !== "setup" && command !== "skill")) {
    process.stdout.write(`${HELP}\n`);
    if (!values.help) process.exitCode = 1;
    return;
  }
  jsonMode = values.json;
  if (values.default !== "on" && values.default !== "off")
    throw new SetupError("--default must be on or off.");
  const wait = Number(values.wait);
  const options: Options = {
    server: values.server,
    agents: values.agents,
    useByDefault: values.default === "on",
    json: values.json,
    open: !values["no-open"],
    wait: Number.isFinite(wait) && wait >= 0 ? Math.min(wait, 900) : 120,
  };
  if (command === "skill") await addSkill(step, options);
  else if (step === "plan") await plan(options);
  else if (step === "start") await start(options);
  else if (step === "finish") await finish(options);
  else if (step === undefined && process.stdin.isTTY && !values.json) await interactive(options);
  else if (step === undefined)
    throw new SetupError(
      "Run the steps one at a time: setup plan, then setup start, then setup finish. See --help."
    );
  else throw new SetupError(`Unknown step "${step}". See --help.`);
}

main().catch((error: unknown) => {
  const known = error instanceof SetupError || error instanceof ConfigError;
  const message = known ? error.message : "Mokara setup failed unexpectedly.";
  if (jsonMode) process.stdout.write(`${JSON.stringify({ status: "error", message })}\n`);
  else process.stderr.write(`${message}\n`);
  process.exitCode = error instanceof SetupError ? error.exitCode : 1;
});
