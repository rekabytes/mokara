import { createHash } from "node:crypto";
import { isObject } from "./files.js";
import { VERSION } from "./version.js";

export class SetupError extends Error {
  constructor(
    message: string,
    readonly exitCode = 1
  ) {
    super(message);
  }
}

/** The MCP URL shown on the Mokara docs page, for example https://example.com/api/mcp. */
export function parseServer(raw: string | undefined) {
  if (!raw)
    throw new SetupError(
      "Missing --server. Use the MCP server URL from the Mokara docs page, ending in /api/mcp."
    );
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new SetupError(`--server is not a valid URL: ${raw}`);
  }
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  if (
    !(url.protocol === "https:" || (url.protocol === "http:" && local)) ||
    url.username ||
    url.password ||
    url.search ||
    url.hash ||
    url.pathname.replace(/\/$/, "") !== "/api/mcp"
  )
    throw new SetupError(
      "--server must be an https URL ending in /api/mcp, as shown on the Mokara docs page."
    );
  const server = `${url.origin}/api/mcp`;
  return {
    server,
    api: `${url.origin}/api`,
    origin: url.origin,
  };
}

export const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

type ApiResult = { status: number; body: unknown };
async function post(url: string, body: unknown): Promise<ApiResult> {
  let response: Response;
  try {
    response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(body),
      redirect: "error",
      signal: AbortSignal.timeout(20_000),
    });
  } catch {
    throw new SetupError(
      `Could not reach Mokara at ${new URL(url).origin}. Check the internet connection and the --server URL.`
    );
  }
  return { status: response.status, body: await response.json().catch(() => null) };
}
function errorOf(result: ApiResult) {
  const body = isObject(result.body) ? result.body : {};
  return {
    code: typeof body.error === "string" ? body.error : "unknown_error",
    message: typeof body.message === "string" ? body.message : `Mokara returned ${result.status}.`,
  };
}

export type DeviceStart = {
  device_code: string;
  user_code: string;
  verification_uri: string;
  verification_uri_complete: string;
  expires_in: number;
  interval: number;
};
export async function startDevice(
  api: string,
  machine: string,
  agents: { id: string; name: string }[]
): Promise<DeviceStart> {
  const result = await post(`${api}/mcp/device/start`, { machine, agents });
  const body = result.body;
  if (
    result.status !== 200 ||
    !isObject(body) ||
    typeof body.device_code !== "string" ||
    typeof body.user_code !== "string" ||
    typeof body.verification_uri !== "string" ||
    typeof body.verification_uri_complete !== "string" ||
    typeof body.expires_in !== "number" ||
    typeof body.interval !== "number"
  )
    throw new SetupError(`Mokara could not start sign-in: ${errorOf(result).message}`);
  return {
    device_code: body.device_code,
    user_code: body.user_code,
    verification_uri: body.verification_uri,
    verification_uri_complete: body.verification_uri_complete,
    expires_in: body.expires_in,
    interval: body.interval,
  };
}

export type Issued = { agent: string; token: string };
export type ClaimResult =
  | { state: "pending" | "slow_down" }
  | { state: "approved"; connections: Issued[]; scopes: string[]; expiresAt: string };
export async function claimDevice(
  api: string,
  deviceCode: string,
  replace: string[]
): Promise<ClaimResult> {
  const result = await post(`${api}/mcp/device/token`, { device_code: deviceCode, replace });
  if (result.status === 200 && isObject(result.body)) {
    const body = result.body;
    const connections = Array.isArray(body.connections)
      ? body.connections.flatMap((row): Issued[] =>
          isObject(row) && typeof row.agent === "string" && typeof row.token === "string"
            ? [{ agent: row.agent, token: row.token }]
            : []
        )
      : [];
    return {
      state: "approved",
      connections,
      scopes: Array.isArray(body.scopes)
        ? body.scopes.filter((s): s is string => typeof s === "string")
        : [],
      expiresAt: typeof body.expires_at === "string" ? body.expires_at : "",
    };
  }
  const error = errorOf(result);
  if (error.code === "authorization_pending") return { state: "pending" };
  if (error.code === "slow_down") return { state: "slow_down" };
  if (error.code === "access_denied")
    throw new SetupError("The request was declined in the browser. Nothing was changed.", 3);
  if (error.code === "expired_token")
    throw new SetupError("The sign-in link expired. Run Mokara setup again.", 4);
  throw new SetupError(error.message);
}

/** Calls the MCP server with the new token: initialize, then list_workspaces. */
export async function verifyToken(server: string, token: string) {
  const headers = {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
    Accept: "application/json, text/event-stream",
    "MCP-Protocol-Version": "2025-06-18",
  };
  const call = async (id: number, method: string, params: unknown) => {
    const response = await fetch(server, {
      method: "POST",
      headers,
      body: JSON.stringify({ jsonrpc: "2.0", id, method, params }),
      redirect: "error",
      signal: AbortSignal.timeout(20_000),
    });
    return { ok: response.ok, body: await response.json().catch(() => null) };
  };
  try {
    const init = await call(1, "initialize", {
      protocolVersion: "2025-06-18",
      capabilities: {},
      clientInfo: { name: "mokara-setup", version: VERSION },
    });
    if (!init.ok) return { ok: false as const };
    const listed = await call(2, "tools/call", { name: "list_workspaces", arguments: {} });
    const result = isObject(listed.body) ? listed.body.result : null;
    const content = isObject(result) && Array.isArray(result.content) ? result.content : [];
    const first = content[0];
    let workspaces: string[] | null = null;
    if (isObject(first) && typeof first.text === "string") {
      try {
        const parsed: unknown = JSON.parse(first.text);
        const list = isObject(parsed) ? (parsed.items ?? parsed.workspaces) : parsed;
        if (Array.isArray(list))
          workspaces = list.flatMap((w) =>
            isObject(w) && typeof w.name === "string" ? [w.name] : []
          );
      } catch {
        // Text that is not JSON still proves the call worked.
      }
    }
    return { ok: true as const, workspaces };
  } catch {
    return { ok: false as const };
  }
}
