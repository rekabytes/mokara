import { test } from "node:test";
import assert from "node:assert/strict";
import { NextRequest } from "next/server";

process.env.BACKEND_URL = "http://backend.invalid:4700";

/** A fresh copy each time, because the module remembers the backend's last answer. */
let copy = 0;
async function load() {
  return (await import(`../lib/site-access.server.ts?copy=${++copy}`)).hasSiteAccess;
}
const answer = (required, granted) => async () => Response.json({ required, granted });

test("a public site is asked about once, not on every page", async (t) => {
  const hasSiteAccess = await load();
  const fetch = t.mock.method(globalThis, "fetch", answer(false, true));
  assert.equal(await hasSiteAccess(undefined), true);
  assert.equal(await hasSiteAccess(undefined), true);
  assert.equal(fetch.mock.callCount(), 1);
});

test("a private site checks each visitor and stays locked when the backend fails", async (t) => {
  const hasSiteAccess = await load();
  let cookie;
  const fetch = t.mock.method(globalThis, "fetch", async (_url, init) => {
    cookie = init.headers.cookie;
    return Response.json({ required: true, granted: cookie?.endsWith("=good") ?? false });
  });
  assert.equal(await hasSiteAccess(undefined), false);
  assert.equal(cookie, undefined);
  assert.equal(await hasSiteAccess("good"), true);
  assert.match(cookie, /mokara_site_access=good$/);
  assert.equal(await hasSiteAccess("bad"), false);
  fetch.mock.mockImplementation(async () => {
    throw new Error("backend down");
  });
  assert.equal(await hasSiteAccess("good"), false);
});

test("a public site keeps serving pages when the backend fails", async (t) => {
  const hasSiteAccess = await load();
  t.mock.method(globalThis, "fetch", async () => new Response(null, { status: 502 }));
  assert.equal(await hasSiteAccess(undefined), true);
});

test("a locked site shows the password page at the same address", async (t) => {
  const { proxy } = await import("../proxy.ts");
  t.mock.method(globalThis, "fetch", answer(true, false));
  for (const path of ["/", "/pricing", "/tasks?view=done", "/login", "/apix", "/setup.md/x"]) {
    const response = await proxy(new NextRequest(`https://dev.invalid${path}`));
    assert.equal(
      response.headers.get("x-middleware-rewrite"),
      "https://dev.invalid/site-access",
      path
    );
    assert.match(response.headers.get("x-robots-tag"), /noindex/);
    assert.match(response.headers.get("cache-control"), /no-store/);
  }
  for (const path of [
    "/api/me",
    "/.well-known/oauth-authorization-server",
    "/setup.md",
    "/setup/mokara-1.2.3.tgz",
    "/skills/mokara/SKILL.md",
    "/robots.txt",
  ]) {
    const response = await proxy(new NextRequest(`https://dev.invalid${path}`));
    assert.equal(response.headers.get("x-middleware-rewrite"), null, path);
  }
});
