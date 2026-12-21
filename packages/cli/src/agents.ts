import { spawnSync } from "node:child_process";
import { access, constants } from "node:fs/promises";
import { homedir, platform } from "node:os";
import { delimiter, join } from "node:path";
import {
  ConfigError,
  child,
  exists,
  isObject,
  readJsonObject,
  readText,
  writeAtomic,
  writeJson,
  type JsonObject,
} from "./files.js";

export const SERVER_NAME = "mokara";
const TOKEN_PATTERN = /mk_mcp_[A-Za-z0-9_-]{43}/;

export type Agent = {
  /** Stable id sent to Mokara and used for --agents. */
  id: string;
  /** Shown to the user and used in the connection name. */
  name: string;
  /** Agent id understood by the skills CLI (`npx skills add --agent`). */
  skillAgent: string;
  /** Where the server entry goes, for the plan. */
  target: string;
  detect(): Promise<boolean>;
  /** The Mokara token this agent holds now, if any, so setup can replace it. */
  currentToken(): Promise<string | null>;
  write(server: string, token: string): Promise<void>;
};

const home = homedir();

async function onPathAsync(command: string) {
  const names = platform() === "win32" ? [`${command}.cmd`, `${command}.exe`, command] : [command];
  for (const dir of (process.env.PATH ?? "").split(delimiter).filter(Boolean))
    for (const name of names) {
      try {
        await access(join(dir, name), constants.X_OK);
        return true;
      } catch {
        // Not here.
      }
    }
  return false;
}

function tokenIn(value: unknown): string | null {
  if (!isObject(value)) return null;
  const headers = value.headers ?? value.http_headers;
  if (!isObject(headers)) return null;
  const auth = headers.Authorization ?? headers.authorization;
  return typeof auth === "string" ? (TOKEN_PATTERN.exec(auth)?.[0] ?? null) : null;
}
const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });

/** An agent whose MCP servers live in one key of a JSON file. */
function jsonAgent(options: {
  id: string;
  name: string;
  skillAgent: string;
  path: string;
  marker: string;
  serversKey: string;
  entry: (server: string, token: string) => JsonObject;
}): Agent {
  return {
    id: options.id,
    name: options.name,
    skillAgent: options.skillAgent,
    target: options.path,
    detect: () => exists(options.marker),
    async currentToken() {
      try {
        const config = await readJsonObject(options.path);
        const servers = config[options.serversKey];
        return isObject(servers) ? tokenIn(servers[SERVER_NAME]) : null;
      } catch {
        return null;
      }
    },
    async write(server, token) {
      const config = await readJsonObject(options.path);
      child(config, options.serversKey, options.path)[SERVER_NAME] = options.entry(server, token);
      await writeJson(options.path, config);
    },
  };
}

// ---- Claude Code: use its own CLI so we never race its live ~/.claude.json writes.
function claudeEnv() {
  // `claude mcp` refuses some operations when it thinks it runs inside a session.
  const env = { ...process.env };
  delete env.CLAUDECODE;
  return env;
}
const claudeCode: Agent = {
  id: "claude-code",
  name: "Claude Code",
  skillAgent: "claude-code",
  target: "claude mcp (user scope)",
  detect: () => onPathAsync("claude"),
  async currentToken() {
    try {
      const config = await readJsonObject(join(home, ".claude.json"));
      const servers = config.mcpServers;
      return isObject(servers) ? tokenIn(servers[SERVER_NAME]) : null;
    } catch {
      return null;
    }
  },
  async write(server, token) {
    const json = JSON.stringify({ type: "http", url: server, headers: bearer(token) });
    const options = { env: claudeEnv(), encoding: "utf8" as const, shell: platform() === "win32" };
    spawnSync("claude", ["mcp", "remove", "--scope", "user", SERVER_NAME], options);
    // Prefer stdin so the token never appears in the process list.
    let result = spawnSync("claude", ["mcp", "add-json", "--scope", "user", SERVER_NAME, "-"], {
      ...options,
      input: json,
    });
    if (result.status !== 0)
      result = spawnSync(
        "claude",
        ["mcp", "add-json", "--scope", "user", SERVER_NAME, json],
        options
      );
    if (result.status !== 0)
      throw new ConfigError(
        "Could not add Mokara with `claude mcp add-json`. Update Claude Code and run setup again."
      );
  },
};

// ---- Codex: TOML. Replace only the [mcp_servers.mokara] tables, keep the rest byte for byte.
const codexHome = process.env.CODEX_HOME || join(home, ".codex");
const codexPath = join(codexHome, "config.toml");
const tableHeader = /^\s*\[\[?\s*([^\]]+?)\s*\]\]?\s*(#.*)?$/;
function isMokaraTable(name: string) {
  const normalized = name.replace(/\s+/g, "").replace(/"/g, "");
  return (
    normalized === `mcp_servers.${SERVER_NAME}` ||
    normalized.startsWith(`mcp_servers.${SERVER_NAME}.`)
  );
}
function splitCodex(text: string) {
  const kept: string[] = [];
  const removed: string[] = [];
  let inMokara = false;
  for (const line of text.split("\n")) {
    const header = tableHeader.exec(line);
    if (header?.[1] !== undefined) inMokara = isMokaraTable(header[1]);
    (inMokara ? removed : kept).push(line);
  }
  return { kept: kept.join("\n"), removed: removed.join("\n") };
}
const tomlString = (value: string) => JSON.stringify(value);
const codex: Agent = {
  id: "codex",
  name: "Codex",
  skillAgent: "codex",
  target: codexPath,
  detect: async () => (await exists(codexHome)) || (await onPathAsync("codex")),
  async currentToken() {
    const text = await readText(codexPath);
    return text ? (TOKEN_PATTERN.exec(splitCodex(text).removed)?.[0] ?? null) : null;
  },
  async write(server, token) {
    const text = (await readText(codexPath)) ?? "";
    const { kept } = splitCodex(text);
    if (/^\s*mcp_servers\.mokara\s*=|^\s*mokara\s*=\s*\{/m.test(kept))
      throw new ConfigError(
        `${codexPath} defines Mokara in a form setup cannot edit safely. Remove that entry and run setup again.`
      );
    const block = [
      `[mcp_servers.${SERVER_NAME}]`,
      `url = ${tomlString(server)}`,
      "",
      `[mcp_servers.${SERVER_NAME}.http_headers]`,
      `Authorization = ${tomlString(`Bearer ${token}`)}`,
      "",
    ].join("\n");
    const base = kept.replace(/\s*$/, "");
    await writeAtomic(codexPath, base ? `${base}\n\n${block}` : block);
  },
};

// ---- OpenCode: refuse .jsonc (comments) rather than strip them.
const opencodeDir = join(process.env.XDG_CONFIG_HOME || join(home, ".config"), "opencode");
const opencodeJson = jsonAgent({
  id: "opencode",
  name: "OpenCode",
  skillAgent: "opencode",
  path: join(opencodeDir, "opencode.json"),
  marker: opencodeDir,
  serversKey: "mcp",
  // oauth: false, or OpenCode tries its own sign-in before sending the header.
  entry: (url, token) => ({
    type: "remote",
    url,
    enabled: true,
    oauth: false,
    headers: bearer(token),
  }),
});
const opencode: Agent = {
  ...opencodeJson,
  detect: async () => (await exists(opencodeDir)) || (await onPathAsync("opencode")),
  async write(server, token) {
    if (
      !(await exists(join(opencodeDir, "opencode.json"))) &&
      (await exists(join(opencodeDir, "opencode.jsonc")))
    )
      throw new ConfigError(
        `${join(opencodeDir, "opencode.jsonc")} has comments, so setup will not edit it. Add Mokara to it by hand.`
      );
    await opencodeJson.write(server, token);
  },
};

function vscodeUserDir() {
  if (platform() === "darwin") return join(home, "Library", "Application Support", "Code", "User");
  if (platform() === "win32")
    return join(process.env.APPDATA || join(home, "AppData", "Roaming"), "Code", "User");
  return join(process.env.XDG_CONFIG_HOME || join(home, ".config"), "Code", "User");
}

export const AGENTS: Agent[] = [
  claudeCode,
  codex,
  opencode,
  jsonAgent({
    id: "pi",
    name: "Pi",
    skillAgent: "pi",
    path: join(home, ".pi", "agent", "mcp.json"),
    marker: join(home, ".pi", "agent"),
    serversKey: "mcpServers",
    entry: (url, token) => ({ url, headers: bearer(token) }),
  }),
  jsonAgent({
    id: "cursor",
    name: "Cursor",
    skillAgent: "cursor",
    path: join(home, ".cursor", "mcp.json"),
    marker: join(home, ".cursor"),
    serversKey: "mcpServers",
    entry: (url, token) => ({ url, headers: bearer(token) }),
  }),
  jsonAgent({
    id: "vscode",
    name: "VS Code",
    skillAgent: "github-copilot",
    path: join(vscodeUserDir(), "mcp.json"),
    marker: vscodeUserDir(),
    serversKey: "servers",
    entry: (url, token) => ({ type: "http", url, headers: bearer(token) }),
  }),
  jsonAgent({
    id: "windsurf",
    name: "Windsurf",
    skillAgent: "windsurf",
    path: join(home, ".codeium", "windsurf", "mcp_config.json"),
    marker: join(home, ".codeium", "windsurf"),
    serversKey: "mcpServers",
    entry: (serverUrl, token) => ({ serverUrl, headers: bearer(token) }),
  }),
  jsonAgent({
    id: "gemini",
    name: "Gemini CLI",
    skillAgent: "gemini-cli",
    path: join(home, ".gemini", "settings.json"),
    marker: join(home, ".gemini"),
    serversKey: "mcpServers",
    entry: (httpUrl, token) => ({ httpUrl, headers: bearer(token) }),
  }),
];

export async function detectAgents() {
  const found: Agent[] = [];
  for (const agent of AGENTS) if (await agent.detect()) found.push(agent);
  return found;
}
