import { realpath } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import { ConfigError, exists, readText, writeAtomic } from "./files.js";

/** The rule that makes Mokara an agent's default for task work. The docs page
 * and setup.md show the same text; a frontend test keeps them in step. */
export const DEFAULT_RULE =
  "When I ask about tasks, projects, KPIs or planned work, use Mokara unless I name another tool. " +
  "Don't create or change anything in Mokara unless I ask. Asking you to work on a task covers " +
  "moving it to In progress when you start and to Done when it's finished.";

const START = "<!-- mokara:start (added by Mokara setup) -->";
const END = "<!-- mokara:end -->";
const startPattern = /<!-- mokara:start\b[^\n]*?-->/g;
const endPattern = /<!-- mokara:end -->/g;

const home = homedir();
const claudeRules = join(home, ".claude", "CLAUDE.md");

/** The global rules file an agent reads, or null when it has none setup can edit. */
export async function rulesPath(agentId: string): Promise<string | null> {
  switch (agentId) {
    case "claude-code":
      return claudeRules;
    case "codex": {
      // Codex reads the override instead of AGENTS.md when it has content.
      const dir = process.env.CODEX_HOME || join(home, ".codex");
      const override = join(dir, "AGENTS.override.md");
      return (await readText(override))?.trim() ? override : join(dir, "AGENTS.md");
    }
    case "opencode": {
      // Without its own AGENTS.md, OpenCode reads Claude Code's file. Creating
      // one would hide those rules, so add to the file it already uses.
      const dir = process.env.XDG_CONFIG_HOME || join(home, ".config");
      const own = join(dir, "opencode", "AGENTS.md");
      return !(await exists(own)) && (await exists(claudeRules)) ? claudeRules : own;
    }
    case "pi": {
      const dir = join(home, ".pi", "agent");
      const own = join(dir, "AGENTS.md");
      const other = join(dir, "CLAUDE.md");
      return !(await exists(own)) && (await exists(other)) ? other : own;
    }
    case "vscode":
      return join(home, ".copilot", "copilot-instructions.md");
    case "gemini":
      return join(home, ".gemini", "GEMINI.md");
    default:
      // Cursor keeps user rules in its settings, and Windsurf's file has moved
      // between versions, so the user adds the rule there by hand.
      return null;
  }
}

/** Finds the Mokara block. Anything but one complete block is left alone. */
function findBlock(text: string, path: string) {
  const starts = [...text.matchAll(startPattern)];
  const ends = [...text.matchAll(endPattern)];
  const start = starts[0];
  const end = ends[0];
  if (!start && !end) return null;
  if (!start || !end || starts.length > 1 || ends.length > 1 || end.index < start.index)
    throw new ConfigError(
      `${path} has a damaged Mokara block. Remove the mokara:start and mokara:end lines and run setup again.`
    );
  return { from: start.index, to: end.index + end[0].length };
}

/** Returns the text with the rule added or updated. Everything else is kept as it is. */
export function addRule(text: string, path: string) {
  const eol = text.includes("\r\n") ? "\r\n" : "\n";
  const block = [START, DEFAULT_RULE, END].join(eol);
  const found = findBlock(text, path);
  if (found) return text.slice(0, found.from) + block + text.slice(found.to);
  if (!text.trim()) return block + eol;
  const gap = text.endsWith(eol + eol) ? "" : text.endsWith(eol) ? eol : eol + eol;
  return text + gap + block + eol;
}

/** Returns the text without the rule and the blank line setup put before it. */
export function removeRule(text: string, path: string) {
  const found = findBlock(text, path);
  if (!found) return text;
  const before = text.slice(0, found.from).replace(/(\r?\n)\r?\n$/, "$1");
  return before + text.slice(found.to).replace(/^\r?\n/, "");
}

export type RuleResult = {
  status: "added" | "removed" | "unchanged" | "manual" | "failed";
  path?: string;
  detail?: string;
};

/** Turns the default rule on or off for one agent. Never throws: the
 * connection works without the rule. */
export async function setRule(agentId: string, on: boolean): Promise<RuleResult> {
  let path: string | undefined;
  try {
    const file = await rulesPath(agentId);
    if (!file) return { status: "manual" };
    path = file;
    const current = await readText(path);
    const text = current ?? "";
    if (!on) {
      const next = removeRule(text, path);
      if (next === text) return { status: "unchanged", path };
      await writeAtomic(await realPath(path), next);
      return { status: "removed", path };
    }
    const next = addRule(text, path);
    if (next === current) return { status: "unchanged", path };
    await writeAtomic(await realPath(path), next);
    return { status: "added", path };
  } catch (error) {
    return {
      status: "failed",
      path,
      detail: error instanceof ConfigError ? error.message : "Could not write the rules file.",
    };
  }
}

/** Rules files are often symlinks to one shared file. Write to the file itself,
 * because replacing the link would split them. */
async function realPath(path: string) {
  return (await exists(path)) ? await realpath(path) : path;
}
