import { chmod, mkdir, readFile, rename, stat, writeFile } from "node:fs/promises";
import { homedir, platform } from "node:os";
import { dirname, join } from "node:path";
import { setupAgent } from "@mokara/shared/agents";

/** Folders an agent lets people move, and where they are when nobody has. */
function movedFolders(): [from: string, to: string | undefined][] {
  const { env } = process;
  const windowsData =
    platform() === "win32" ? env.APPDATA || join(homedir(), "AppData", "Roaming") : undefined;
  return [
    ["~/.claude/", env.CLAUDE_CONFIG_DIR],
    ["~/.codex/", env.CODEX_HOME],
    ["~/.pi/agent/", env.PI_CODING_AGENT_DIR],
    ["~/.config/devin/", windowsData && join(windowsData, "devin")],
    ["~/.config/", env.XDG_CONFIG_HOME],
  ];
}

/** Turns "~/x", as the shared agent list writes it, into a path on this computer. */
export function fromHome(path: string) {
  if (!path.startsWith("~/")) throw new Error(`Not a path in the home folder: ${path}`);
  // Claude Code keeps this file beside its folder, or inside a folder that was moved.
  if (path === setupAgent("claude-code").settings && process.env.CLAUDE_CONFIG_DIR)
    return join(process.env.CLAUDE_CONFIG_DIR, ".claude.json");
  for (const [from, to] of movedFolders())
    if (to && path.startsWith(from)) return join(to, ...path.slice(from.length).split("/"));
  return join(homedir(), ...path.slice(2).split("/"));
}

export async function exists(path: string) {
  try {
    await stat(path);
    return true;
  } catch {
    return false;
  }
}

export async function readText(path: string): Promise<string | null> {
  try {
    return await readFile(path, "utf8");
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === "ENOENT") return null;
    throw error;
  }
}

/** Write via a temp file and rename, so a crash never leaves half a config.
 * New files are private (0600); existing files keep their mode. */
export async function writeAtomic(path: string, text: string) {
  await mkdir(dirname(path), { recursive: true });
  let mode = 0o600;
  try {
    mode = (await stat(path)).mode & 0o777;
  } catch {
    // New file.
  }
  const temp = `${path}.mokara-${process.pid}.tmp`;
  await writeFile(temp, text, { mode });
  await chmod(temp, mode);
  await rename(temp, path);
}

export type JsonObject = { [key: string]: unknown };
export function isObject(value: unknown): value is JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export class ConfigError extends Error {}

/** Reads a JSON object file. A missing file is an empty object. Files with
 * comments or invalid JSON are refused, never rewritten. */
export async function readJsonObject(path: string): Promise<JsonObject> {
  const text = await readText(path);
  if (text === null || !text.trim()) return {};
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new ConfigError(
      `${path} is not plain JSON (it may contain comments). Add Mokara to it by hand.`
    );
  }
  if (!isObject(parsed)) throw new ConfigError(`${path} does not contain a JSON object.`);
  return parsed;
}

export async function writeJson(path: string, value: JsonObject) {
  await writeAtomic(path, `${JSON.stringify(value, null, 2)}\n`);
}

/** Returns obj[key] as an object, creating it when absent. */
export function child(obj: JsonObject, key: string, path: string): JsonObject {
  const value = obj[key];
  if (value === undefined) {
    const created: JsonObject = {};
    obj[key] = created;
    return created;
  }
  if (!isObject(value)) throw new ConfigError(`"${key}" in ${path} is not an object.`);
  return value;
}
