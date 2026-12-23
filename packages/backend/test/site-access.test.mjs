import { beforeEach, mock, test } from "node:test";
import assert from "node:assert/strict";
import { Hono } from "hono";

const env = {
  AUTH_SECRET: "test-only-auth-secret-at-least-32-characters",
  AUTH_PROXY_SECRET: "",
  DEV_ACCESS_PASSWORD: "",
};
let attempts;
await mock.module("../src/env.ts", { namedExports: { env, isProd: true } });
await mock.module("../src/redis.ts", {
  namedExports: { getRedis: () => ({ eval: async () => [++attempts, 600] }) },
});
const { siteAccessGuard } = await import("../src/middleware/site-access.ts");
const { siteAccessRoutes } = await import("../src/routes/site-access.ts");

const PASSWORD = "test-only-site-password";
const app = new Hono();
app.use("/api/*", siteAccessGuard);
app.route("/api/site-access", siteAccessRoutes);
app.all("*", (c) => c.text("reached"));

const request = (path, { method = "GET", cookie, body } = {}) =>
  app.request(path, {
    method,
    headers: {
      ...(cookie ? { cookie } : {}),
      ...(body ? { "content-type": "application/json" } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
const enter = (password) => request("/api/site-access", { method: "POST", body: { password } });
const cookieOf = (response) => response.headers.get("set-cookie").split(";")[0];

beforeEach(() => {
  attempts = 0;
  env.DEV_ACCESS_PASSWORD = PASSWORD;
});

test("an empty password leaves the site public", async () => {
  env.DEV_ACCESS_PASSWORD = "";
  assert.equal((await request("/api/me")).status, 200);
  assert.deepEqual(await (await request("/api/site-access")).json(), {
    required: false,
    granted: true,
  });
  const response = await enter("");
  assert.equal(response.status, 404);
  assert.equal(response.headers.get("set-cookie"), null);
});

test("the right password opens the API and the wrong one does not", async () => {
  const blocked = await request("/api/me");
  assert.equal(blocked.status, 403);
  assert.equal((await blocked.json()).error, "site_access_required");

  const wrong = await enter("not-the-password");
  assert.equal(wrong.status, 401);
  assert.equal(wrong.headers.get("set-cookie"), null);

  const right = await enter(PASSWORD);
  assert.equal(right.status, 204);
  const header = right.headers.get("set-cookie");
  assert.match(header, /^__Host-mokara_site_access=/);
  for (const flag of [/HttpOnly/, /Secure/, /SameSite=Lax/, /Path=\//]) assert.match(header, flag);
  assert.equal(header.includes(PASSWORD), false);

  const cookie = cookieOf(right);
  assert.equal((await request("/api/me", { cookie })).status, 200);
  assert.deepEqual(await (await request("/api/site-access", { cookie })).json(), {
    required: true,
    granted: true,
  });
});

test("changing the password locks out cookies from the old one", async () => {
  const cookie = cookieOf(await enter(PASSWORD));
  env.DEV_ACCESS_PASSWORD = "another-site-password";
  assert.equal((await request("/api/me", { cookie })).status, 403);
  assert.equal(
    (await request("/api/me", { cookie: "__Host-mokara_site_access=forged" })).status,
    403
  );
});

test("guessing is rate limited", async () => {
  attempts = 30;
  const response = await enter(PASSWORD);
  assert.equal(response.status, 429);
  assert.equal(response.headers.get("retry-after"), "600");
});

test("machine callers reach their own checks and nearby paths stay locked", async () => {
  for (const [path, method] of [
    ["/health", "GET"],
    ["/api/billing/webhook", "POST"],
    ["/api/integrations/github/webhook", "POST"],
    ["/api/admin/login", "POST"],
    ["/api/mcp", "POST"],
    ["/api/mcp/oauth/token", "POST"],
    ["/api/mcp/device/start", "POST"],
    ["/api/support-public/sites/one", "GET"],
  ])
    assert.equal((await request(path, { method })).status, 200, path);
  for (const [path, method] of [
    ["/api/admin-evil", "GET"],
    ["/api/billing/webhook/extra", "POST"],
    ["/api/mcp/oauth/consent", "POST"],
    ["/api/me/mcp-device", "GET"],
    ["/api/support-public/sites/one", "POST"],
    ["/api/support-public/sites/one/tickets", "POST"],
    ["/api/auth/login", "POST"],
  ])
    assert.equal((await request(path, { method })).status, 403, path);
});
