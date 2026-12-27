import { DAYS } from "@mokara/shared/limits";
import { randomInt } from "node:crypto";
import { Hono, type Context } from "hono";
import { bodyLimit } from "hono/body-limit";
import { getConnInfo } from "@hono/node-server/conninfo";
import { z } from "zod";
import { prisma } from "../db.ts";
import { env } from "../env.ts";
import { getRedis } from "../redis.ts";
import { authClientIp, ipBucket } from "../lib/auth-protection.ts";
import {
  mcpDeviceApproveSchema,
  mcpDeviceStartSchema,
  mcpDeviceTokenSchema,
} from "../lib/validation.ts";
import { validate } from "../lib/validate.ts";
import type { Vars } from "../middleware/auth.ts";
import { checkLimit, hashCredential, newCredential } from "./access.ts";
import { McpFailure, handleMcpHttpError } from "./errors.ts";
import { mcpOAuthConfig } from "./oauth-config.ts";
import { oauthSecret } from "./oauth-model.ts";
import { MCP_SCOPES } from "@mokara/shared/agent-access";
import { validateRepositoryGrant } from "./repositories.ts";

// Device sign-in (RFC 8628 style) for the local setup command. One browser
// approval issues one named connection per agent. Pending requests live in
// Redis only; plaintext tokens exist only in the claim response.
const REQUEST_SECONDS = 600;
const POLL_SECONDS = 5;
// No vowels, so a code never spells a word; no look-alike letters.
const CODE_ALPHABET = "BCDFGHJKLMNPQRSTVWXZ";

const storedSchema = z.object({
  userCode: z.string(),
  machine: z.string(),
  agents: z.array(z.object({ id: z.string(), name: z.string() })),
  status: z.enum(["pending", "approved", "denied"]),
  grant: z
    .object({
      userId: z.string(),
      workspaceIds: z.array(z.string()),
      scopes: z.array(z.enum(MCP_SCOPES)),
    })
    .optional(),
});
type DeviceRequest = z.infer<typeof storedSchema>;

const requestKey = (deviceHash: string) => `mcp:device:${deviceHash}`;
const codeKey = (userCode: string) => `mcp:device-code:${userCode}`;

function remotePeer(c: Context): string | undefined {
  return c.env?.incoming ? getConnInfo(c).remote.address : undefined;
}
function newUserCode() {
  let code = "";
  for (let i = 0; i < 8; i++) code += CODE_ALPHABET[randomInt(CODE_ALPHABET.length)];
  return `${code.slice(0, 4)}-${code.slice(4)}`;
}
/** Accepts "bcdf ghjk", "BCDFGHJK" or "BCDF-GHJK". */
export function normalizeUserCode(raw: string) {
  const letters = raw.toUpperCase().replace(/[^A-Z]/g, "");
  if (letters.length !== 8 || [...letters].some((ch) => !CODE_ALPHABET.includes(ch))) return null;
  return `${letters.slice(0, 4)}-${letters.slice(4)}`;
}
function requireDeviceConfig() {
  const config = mcpOAuthConfig();
  if (!config)
    throw new McpFailure("service_unavailable", "Agent setup is not available right now.", 503);
  return config;
}
function parseStored(raw: string | null): DeviceRequest | null {
  if (!raw) return null;
  try {
    const parsed = storedSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}
const expiredRequest = () =>
  new McpFailure(
    "mcp_device_expired",
    "We couldn't find an open setup request for that code. Check the code, or run Mokara setup again from your agent.",
    404
  );

async function findByUserCode(raw: string) {
  const userCode = normalizeUserCode(raw);
  if (!userCode) throw expiredRequest();
  const redis = getRedis();
  const deviceHash = await redis.get(codeKey(userCode));
  if (!deviceHash) throw expiredRequest();
  const stored = await redis.get(requestKey(deviceHash));
  const request = parseStored(stored);
  if (!stored || !request || request.userCode !== userCode) throw expiredRequest();
  return { deviceHash, stored, request };
}

// Replace the stored JSON only if nobody changed it since we read it.
const UPDATE_SCRIPT = `
if redis.call('GET', KEYS[1]) ~= ARGV[1] then return 0 end
redis.call('SET', KEYS[1], ARGV[2], 'KEEPTTL')
return 1
`;
// Single-use claim: the request and its user code disappear together.
const CONSUME_SCRIPT = `
if redis.call('GET', KEYS[1]) ~= ARGV[1] then return 0 end
redis.call('DEL', KEYS[1], KEYS[2])
return 1
`;

// Public endpoints called by the setup command (no browser session).
export const mcpDeviceRoutes = new Hono<{ Variables: Vars }>();
mcpDeviceRoutes.onError(handleMcpHttpError);
mcpDeviceRoutes.use("*", async (c, next) => {
  c.header("Cache-Control", "no-store");
  c.header("Pragma", "no-cache");
  c.header("Referrer-Policy", "no-referrer");
  await checkLimit("mcpOAuthGlobal", "global");
  await checkLimit(
    "mcpOAuthPeer",
    ipBucket(authClientIp(c.req.raw.headers, remotePeer(c), env.AUTH_PROXY_SECRET))
  );
  await next();
});
mcpDeviceRoutes.use(
  "*",
  bodyLimit({
    maxSize: 16 * 1024,
    onError: () => {
      throw new McpFailure("validation_error", "Request is too large.", 413);
    },
  })
);
mcpDeviceRoutes.post("/start", validate("json", mcpDeviceStartSchema), async (c) => {
  const config = requireDeviceConfig();
  const input = c.req.valid("json");
  const redis = getRedis();
  const deviceCode = oauthSecret("");
  const deviceHash = hashCredential(deviceCode);
  let userCode = "";
  // A collision is unlikely (20^8 codes); retry a few times before giving up.
  for (let attempt = 0; attempt < 5 && !userCode; attempt++) {
    const candidate = newUserCode();
    const ok = await redis.set(codeKey(candidate), deviceHash, "EX", REQUEST_SECONDS, "NX");
    if (ok) userCode = candidate;
  }
  if (!userCode)
    throw new McpFailure("service_unavailable", "Agent setup is busy. Try again shortly.", 503);
  const request: DeviceRequest = {
    userCode,
    machine: input.machine,
    agents: input.agents,
    status: "pending",
  };
  await redis.set(requestKey(deviceHash), JSON.stringify(request), "EX", REQUEST_SECONDS);
  const verification = `${config.origin}/mcp/device`;
  return c.json({
    device_code: deviceCode,
    user_code: userCode,
    verification_uri: verification,
    verification_uri_complete: `${verification}?code=${userCode}`,
    expires_in: REQUEST_SECONDS,
    interval: POLL_SECONDS,
  });
});
mcpDeviceRoutes.post("/token", validate("json", mcpDeviceTokenSchema), async (c) => {
  const input = c.req.valid("json");
  const redis = getRedis();
  const deviceHash = hashCredential(input.device_code);
  const stored = await redis.get(requestKey(deviceHash));
  const request = parseStored(stored);
  if (!stored || !request)
    throw new McpFailure(
      "expired_token",
      "The sign-in request expired. Run Mokara setup again.",
      400
    );
  // Polling faster than the interval gets slow_down, as in RFC 8628.
  const pollOk = await redis.set(
    `mcp:device-poll:${deviceHash}`,
    "1",
    "EX",
    POLL_SECONDS - 1,
    "NX"
  );
  if (!pollOk)
    throw new McpFailure("slow_down", "Polling too fast. Wait a few seconds between checks.", 400);
  if (request.status === "pending")
    throw new McpFailure("authorization_pending", "Waiting for approval in the browser.", 400);
  if (
    (await redis.eval(
      CONSUME_SCRIPT,
      2,
      requestKey(deviceHash),
      codeKey(request.userCode),
      stored
    )) !== 1
  )
    throw new McpFailure(
      "expired_token",
      "The sign-in request was already used. Run Mokara setup again.",
      400
    );
  if (request.status === "denied" || !request.grant)
    throw new McpFailure(
      "access_denied",
      "The request was declined in the browser. Nothing was changed.",
      400
    );
  const grant = request.grant;
  const expiresAt = new Date(Date.now() + DAYS.agentConnection * 86_400_000);
  const issued = await prisma.$transaction(async (db) => {
    if (input.replace.length)
      await db.mcpConnection.updateMany({
        where: { userId: grant.userId, tokenHash: { in: input.replace }, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    const rows = [];
    for (const agent of request.agents) {
      const { token, tokenHash } = newCredential();
      const row = await db.mcpConnection.create({
        data: {
          userId: grant.userId,
          name: `${agent.name} on ${request.machine}`,
          workspaceIds: grant.workspaceIds,
          tokenHash,
          scopes: grant.scopes,
          expiresAt,
        },
        select: { id: true },
      });
      rows.push({ agent: agent.id, connection_id: row.id, token });
    }
    return rows;
  });
  return c.json({
    connections: issued,
    scopes: grant.scopes,
    workspace_ids: grant.workspaceIds,
    expires_at: expiresAt.toISOString(),
  });
});

// Browser-session endpoints for the approval page.
export const mcpDeviceApprovalRoutes = new Hono<{ Variables: Vars }>();
mcpDeviceApprovalRoutes.onError(handleMcpHttpError);
mcpDeviceApprovalRoutes.use("*", async (c, next) => {
  c.header("Cache-Control", "no-store");
  // Guessing user codes from a signed-in session is rate limited too.
  await checkLimit("mcpOAuthPeer", `device:${c.get("userId")}`);
  await next();
});
mcpDeviceApprovalRoutes.get("/", async (c) => {
  const { deviceHash, request } = await findByUserCode(c.req.query("code") ?? "");
  if (request.status !== "pending") throw expiredRequest();
  const ttl = await getRedis().ttl(requestKey(deviceHash));
  const memberships = await prisma.teamMember.findMany({
    where: { userId: c.get("userId") },
    select: { team: { select: { id: true, name: true } } },
    orderBy: { teamId: "asc" },
  });
  return c.json({
    user_code: request.userCode,
    machine: request.machine,
    agents: request.agents,
    expires_in: Math.max(0, ttl),
    connection_days: DAYS.agentConnection,
    workspaces: memberships.map((row) => row.team),
  });
});
mcpDeviceApprovalRoutes.post("/", validate("json", mcpDeviceApproveSchema), async (c) => {
  const input = c.req.valid("json");
  const userId = c.get("userId");
  const { deviceHash, stored, request } = await findByUserCode(input.code);
  if (request.status !== "pending") throw expiredRequest();
  let next: DeviceRequest;
  if (!input.approve) next = { ...request, status: "denied" };
  else {
    if (!input.workspace_ids.length)
      throw new McpFailure("validation_error", "Choose at least one workspace.", 400);
    const members = await prisma.teamMember.findMany({
      where: { userId, teamId: { in: input.workspace_ids } },
      select: { teamId: true },
    });
    if (members.length !== input.workspace_ids.length)
      throw new McpFailure("mcp_workspace_forbidden", "Choose workspaces you belong to.", 403);
    validateRepositoryGrant(input.scopes, []);
    await checkLimit("mcpIssue", userId);
    next = {
      ...request,
      status: "approved",
      grant: { userId, workspaceIds: input.workspace_ids, scopes: input.scopes },
    };
  }
  if (
    (await getRedis().eval(
      UPDATE_SCRIPT,
      1,
      requestKey(deviceHash),
      stored,
      JSON.stringify(next)
    )) !== 1
  )
    throw expiredRequest();
  return c.json({ status: next.status, agents: request.agents.length });
});
