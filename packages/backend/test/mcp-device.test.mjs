import { test, beforeEach, mock } from "node:test";
import assert from "node:assert/strict";
import { randomUUID, createHash } from "node:crypto";
import { Hono } from "hono";
const origin = "https://mokara.example";
const userId = randomUUID(),
  otherUserId = randomUUID(),
  workspaceId = randomUUID(),
  foreignWorkspaceId = randomUUID();
const hash = (raw) => createHash("sha256").update(raw).digest("hex");
let connections, cache, quota, redisDown;

const db = {
  mcpConnection: {
    create: async ({ data }) => {
      const row = { ...data, id: randomUUID(), revokedAt: null, createdAt: new Date() };
      connections.set(row.id, row);
      return { id: row.id };
    },
    updateMany: async ({ where, data }) => {
      let count = 0;
      for (const row of connections.values())
        if (
          row.userId === where.userId &&
          where.tokenHash.in.includes(row.tokenHash) &&
          row.revokedAt === null
        ) {
          Object.assign(row, data);
          count++;
        }
      return { count };
    },
  },
  teamMember: {
    findMany: async ({ where }) =>
      where.teamId
        ? where.teamId.in.filter((id) => id === workspaceId).map((teamId) => ({ teamId }))
        : [{ team: { id: workspaceId, name: "My workspace" } }],
  },
};
db.$transaction = (fn) => fn(db);

mock.module("../src/db.ts", { namedExports: { prisma: db } });
mock.module("../src/env.ts", {
  namedExports: {
    isHosted: true,
    githubConfigured: false,
    env: {
      ENV: "production",
      AUTH_PUBLIC_URL: origin,
      AUTH_SECRET: "test-secret",
      MCP_ALLOWED_ORIGINS: "",
      AUTH_PROXY_SECRET: "",
      CORS_ALLOWED_ORIGINS: origin,
    },
  },
});
mock.module("../src/redis.ts", {
  namedExports: {
    getRedis: () => ({
      get: async (key) => {
        if (redisDown) throw Error("private redis");
        return cache.get(key) ?? null;
      },
      set: async (key, value, ...options) => {
        if (redisDown) throw Error("private redis");
        if (options.includes("NX") && cache.has(key)) return null;
        cache.set(key, value);
        return "OK";
      },
      ttl: async (key) => (cache.has(key) ? 600 : -2),
      eval: async (script, _keys, ...args) => {
        if (redisDown) throw Error("private redis");
        if (script.includes("KEEPTTL")) {
          const [key, expected, next] = args;
          if (cache.get(key) !== expected) return 0;
          cache.set(key, next);
          return 1;
        }
        if (script.includes("'DEL'")) {
          const [requestKey, codeKey, expected] = args;
          if (cache.get(requestKey) !== expected) return 0;
          cache.delete(requestKey);
          cache.delete(codeKey);
          return 1;
        }
        return [quota, 60];
      },
    }),
  },
});
mock.module("../src/lib/logger.ts", {
  namedExports: { log: { error: () => {} } },
});

const { mcpDeviceRoutes, mcpDeviceApprovalRoutes, normalizeUserCode } =
  await import("../src/mcp/device.ts");
const { requireScope } = await import("../src/mcp/access.ts");
const { corsMiddleware } = await import("../src/middleware/cors.ts");
const app = new Hono();
app.use("*", corsMiddleware);
app.route("/api/mcp/device", mcpDeviceRoutes);
app.use("/api/me/*", async (c, next) => {
  if (!c.req.header("cookie")?.includes("session=valid"))
    return c.json({ error: "not_authenticated", message: "login required" }, 401);
  c.set("userId", userId);
  await next();
});
app.route("/api/me/mcp-device", mcpDeviceApprovalRoutes);

beforeEach(() => {
  connections = new Map();
  cache = new Map();
  quota = 1;
  redisDown = false;
});

const agents = [
  { id: "claude-code", name: "Claude Code" },
  { id: "codex", name: "Codex" },
];
function post(path, body, headers = {}) {
  return app.request(path, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
}
async function start(body = { machine: "laptop", agents }) {
  const response = await post("/api/mcp/device/start", body);
  assert.equal(response.status, 200);
  return response.json();
}
// Let the poll interval pass without waiting in real time.
function elapse() {
  for (const key of cache.keys()) if (key.startsWith("mcp:device-poll:")) cache.delete(key);
}
async function poll(deviceCode, replace) {
  elapse();
  const response = await post("/api/mcp/device/token", {
    device_code: deviceCode,
    ...(replace ? { replace } : {}),
  });
  return { status: response.status, body: await response.json() };
}
function decide(code, body = {}, headers = {}) {
  return post(
    "/api/me/mcp-device",
    {
      code,
      approve: true,
      scopes: ["mokara:read", "mokara:write"],
      workspace_ids: [workspaceId],
      ...body,
    },
    { Origin: origin, Cookie: "session=valid", ...headers }
  );
}

test("start returns a readable code and the approval link on the public origin", async () => {
  const started = await start();
  assert.match(started.user_code, /^[BCDFGHJKLMNPQRSTVWXZ]{4}-[BCDFGHJKLMNPQRSTVWXZ]{4}$/);
  assert.match(started.device_code, /^[A-Za-z0-9_-]{43}$/);
  assert.equal(started.verification_uri, `${origin}/mcp/device`);
  assert.equal(started.verification_uri_complete, `${origin}/mcp/device?code=${started.user_code}`);
  assert.equal(started.expires_in, 600);
  assert.equal(started.interval, 5);
  // Only the hash of the device code is stored.
  assert.ok(![...cache.keys()].some((key) => key.includes(started.device_code)));
  assert.ok(cache.has(`mcp:device:${hash(started.device_code)}`));
});

test("start rejects bad agent lists", async () => {
  for (const body of [
    { machine: "laptop", agents: [] },
    { machine: "laptop", agents: [agents[0], agents[0]] },
    { machine: "laptop", agents: [{ id: "Bad Id", name: "x" }] },
    { machine: "x".repeat(37), agents },
    { machine: "laptop", agents, extra: true },
  ])
    assert.equal((await post("/api/mcp/device/start", body)).status, 400);
});

test("user codes are normalized from loose input", () => {
  assert.equal(normalizeUserCode("bcdf ghjk"), "BCDF-GHJK");
  assert.equal(normalizeUserCode("BCDFGHJK"), "BCDF-GHJK");
  assert.equal(normalizeUserCode("ABCD-EFGH"), null);
  assert.equal(normalizeUserCode("BCDF-GHJ"), null);
});

test("polling reports pending, then slow_down when too fast", async () => {
  const started = await start();
  const first = await poll(started.device_code);
  assert.equal(first.status, 400);
  assert.equal(first.body.error, "authorization_pending");
  const fast = await post("/api/mcp/device/token", { device_code: started.device_code });
  assert.equal(fast.status, 400);
  assert.equal((await fast.json()).error, "slow_down");
});

test("approval issues one connection per agent, once", async () => {
  const started = await start();
  const page = await app.request(`/api/me/mcp-device?code=${started.user_code.toLowerCase()}`, {
    headers: { Cookie: "session=valid" },
  });
  assert.equal(page.status, 200);
  const shown = await page.json();
  assert.equal(shown.machine, "laptop");
  assert.deepEqual(shown.agents, agents);
  assert.equal(shown.connection_days, 90);
  assert.deepEqual(shown.workspaces, [{ id: workspaceId, name: "My workspace" }]);

  const approved = await decide(started.user_code);
  assert.equal(approved.status, 200);
  assert.deepEqual(await approved.json(), { status: "approved", agents: 2 });

  const claim = await poll(started.device_code);
  assert.equal(claim.status, 200);
  assert.deepEqual(
    claim.body.connections.map((row) => row.agent),
    ["claude-code", "codex"]
  );
  for (const row of claim.body.connections) assert.match(row.token, /^mk_mcp_[A-Za-z0-9_-]{43}$/);
  assert.deepEqual(claim.body.scopes, ["mokara:read", "mokara:write"]);
  assert.deepEqual(claim.body.workspace_ids, [workspaceId]);
  const rows = [...connections.values()];
  assert.deepEqual(
    rows.map((row) => row.name),
    ["Claude Code on laptop", "Codex on laptop"]
  );
  for (const row of rows) {
    assert.equal(row.userId, userId);
    assert.deepEqual(row.scopes, ["mokara:read", "mokara:write"]);
    const days = (row.expiresAt - Date.now()) / 86_400_000;
    assert.ok(days > 89.9 && days <= 90);
    // Tokens are stored as hashes only.
    assert.ok(claim.body.connections.some((issued) => hash(issued.token) === row.tokenHash));
  }

  const again = await poll(started.device_code);
  assert.equal(again.body.error, "expired_token");
  assert.equal(connections.size, 2);
  // The user code is gone too.
  const reuse = await decide(started.user_code);
  assert.equal(reuse.status, 404);
  assert.equal((await reuse.json()).error, "mcp_device_expired");
});

test("declining issues nothing and the agent sees access_denied", async () => {
  const started = await start();
  const denied = await decide(started.user_code, { approve: false });
  assert.deepEqual(await denied.json(), { status: "denied", agents: 2 });
  const claim = await poll(started.device_code);
  assert.equal(claim.body.error, "access_denied");
  assert.equal(connections.size, 0);
  assert.equal((await poll(started.device_code)).body.error, "expired_token");
});

test("an expired or unknown request cannot be approved or claimed", async () => {
  const started = await start();
  cache.clear();
  assert.equal((await decide(started.user_code)).status, 404);
  assert.equal((await poll(started.device_code)).body.error, "expired_token");
  assert.equal((await decide("not a code")).status, 404);
});

test("approval checks workspace membership, scopes and the issue limit", async () => {
  const started = await start();
  const foreign = await decide(started.user_code, { workspace_ids: [foreignWorkspaceId] });
  assert.equal(foreign.status, 403);
  assert.equal((await foreign.json()).error, "mcp_workspace_forbidden");
  assert.equal((await decide(started.user_code, { workspace_ids: [] })).status, 400);
  assert.equal((await decide(started.user_code, { scopes: ["mokara:everything"] })).status, 400);
  quota = 11;
  assert.equal((await decide(started.user_code)).status, 429);
  quota = 1;
  // Failed attempts leave the request pending.
  assert.equal((await poll(started.device_code)).body.error, "authorization_pending");
  assert.equal((await decide(started.user_code)).status, 200);
});

test("approval needs a signed-in session from a trusted origin", async () => {
  const started = await start();
  assert.equal((await decide(started.user_code, {}, { Cookie: "" })).status, 401);
  assert.equal(
    (await decide(started.user_code, {}, { Origin: "https://evil.example" })).status,
    403
  );
  assert.equal((await poll(started.device_code)).body.error, "authorization_pending");
});

test("replace revokes only the same user's old tokens", async () => {
  const mine = { userId, tokenHash: hash("old-mine"), revokedAt: null };
  const theirs = { userId: otherUserId, tokenHash: hash("old-theirs"), revokedAt: null };
  connections.set("mine", mine);
  connections.set("theirs", theirs);
  const started = await start();
  await decide(started.user_code);
  const claim = await poll(started.device_code, [mine.tokenHash, theirs.tokenHash]);
  assert.equal(claim.status, 200);
  assert.ok(mine.revokedAt instanceof Date);
  assert.equal(theirs.revokedAt, null);
});

test("public endpoints allow origin-less CORS; approval routes do not", async () => {
  for (const path of ["/api/mcp/device/start", "/api/mcp/device/token"]) {
    const preflight = await app.request(path, {
      method: "OPTIONS",
      headers: { Origin: "https://anywhere.example" },
    });
    assert.equal(preflight.status, 204);
    assert.equal(preflight.headers.get("access-control-allow-origin"), "*");
  }
  const approval = await app.request("/api/me/mcp-device", {
    method: "OPTIONS",
    headers: { Origin: "https://anywhere.example" },
  });
  assert.notEqual(approval.headers.get("access-control-allow-origin"), "*");
  const started = await start();
  assert.equal(
    (await post("/api/mcp/device/start", { machine: "laptop", agents })).headers.get(
      "cache-control"
    ),
    "no-store"
  );
  assert.ok(started.device_code);
});

test("Redis failures fail closed", async () => {
  redisDown = true;
  const response = await post("/api/mcp/device/start", { machine: "laptop", agents });
  assert.equal(response.status, 503);
});

test("scope errors name an access level only when it grants the permission", () => {
  const message = (scopes, scope) => {
    try {
      requireScope({ scopes }, scope);
    } catch (error) {
      return error.message;
    }
    return null;
  };
  assert.match(message(["mokara:read"], "mokara:write"), /read-only\..*choose Tasks,/);
  assert.match(
    message(["mokara:read", "mokara:write"], "mokara:github"),
    /does not have that permission\..*choose Tasks \+ GitHub/
  );
  for (const scope of ["mokara:delete", "mokara:drive:upload", "mokara:agent:execute"]) {
    const text = message(["mokara:read", "mokara:write"], scope);
    assert.match(text, /under Detailed permissions/);
    assert.doesNotMatch(text, /choose Tasks/);
  }
  assert.equal(message(["mokara:read"], "mokara:read"), null);
});
