import { test } from "node:test";
import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";
import { renderToStaticMarkup } from "react-dom/server";
import guideModule from "../app/(marketing)/docs/mcp/page.tsx";
import { getMcpConnectionUrl } from "../lib/mcp-connection.server.ts";
import { DEFAULT_RULE, SETUP_AGENTS, setupPackagePath } from "@mokara/shared/agents";
import frontend from "../package.json" with { type: "json" };
import { GET as getSetup } from "../app/setup.md/route.ts";
const McpGuidePage = typeof guideModule === "function" ? guideModule : guideModule.default;
function configureBackend(t) {
  const original = process.env.BACKEND_URL;
  process.env.BACKEND_URL = "http://backend.invalid:4700";
  t.after(() => {
    if (original === undefined) delete process.env.BACKEND_URL;
    else process.env.BACKEND_URL = original;
  });
}
test("docs and both client configurations follow backend discovery at request time", async (t) => {
  configureBackend(t);
  let resource;
  t.mock.method(globalThis, "fetch", async (url, options) => {
    assert.equal(url, "http://backend.invalid:4700/.well-known/oauth-protected-resource/api/mcp");
    assert.equal(options.cache, "no-store");
    assert.equal(options.redirect, "error");
    assert.equal(options.headers, undefined);
    assert.ok(options.signal instanceof AbortSignal);
    return Response.json({ resource });
  });
  for (resource of [
    "https://staging.example.invalid/api/mcp",
    "https://app.example.invalid/api/mcp",
  ]) {
    const html = renderToStaticMarkup(await McpGuidePage());
    assert.equal(html.split(resource).length - 1, 11);
    assert.ok(
      html.includes(`Set up Mokara: read ${new URL("/setup.md", resource).href} and follow it.`)
    );
    const setup = `npx -y ${new URL(setupPackagePath(frontend.version), resource).href}`;
    assert.ok(html.includes(`${setup} skill mokara --server ${resource}`));
    const instructions = await (await getSetup()).text();
    for (const step of ["plan", "start"])
      assert.ok(instructions.includes(`${setup} setup ${step} --server ${resource}`));
    assert.ok(instructions.includes(`${setup} setup finish`));
    // Every agent has its rules file, its steps by hand and a line in the instructions.
    for (const { id, name } of SETUP_AGENTS) {
      assert.ok(html.includes(`<th scope="row">${name}</th>`), name);
      assert.ok(html.includes(`<h3>${name}</h3>`), name);
      assert.ok(instructions.includes(`- ${name}: \`${id}\``), name);
    }
    assert.ok(html.includes("without reconnecting"));
    assert.ok(html.includes("Existing GitHub-enabled connections"));
    assert.ok(!html.includes("Select the repositories again"));
    assert.ok(html.includes("mcpServers"));
    assert.ok(html.includes("servers"));
    assert.ok(!html.includes("mokara.my"));
    assert.ok(!html.includes("localhost"));
  }
});
test("absent backend configuration never inherits a local or production URL", async (t) => {
  configureBackend(t);
  delete process.env.BACKEND_URL;
  const fetch = t.mock.method(globalThis, "fetch", async () => {
    throw Error("unexpected fetch");
  });
  const html = renderToStaticMarkup(await McpGuidePage());
  assert.ok(html.includes("Connection details are temporarily unavailable"));
  assert.equal(fetch.mock.callCount(), 0);
  assert.ok(!html.includes("mokara.my"));
  assert.ok(!html.includes("localhost"));
  assert.ok(!html.includes("&quot;url&quot;"));
  assert.ok(!html.includes("npx"));
  assert.ok(!html.includes("Set up Mokara: read"));
});
test("invalid metadata and backend failures return unavailable instead of invented endpoints", async (t) => {
  configureBackend(t);
  let body;
  t.mock.method(globalThis, "fetch", async () => {
    if (body instanceof Error) throw body;
    return Response.json(body);
  });
  for (body of [
    null,
    {},
    { resource: "javascript:alert(1)" },
    { resource: "https://user:password@host.invalid/api/mcp" },
    { resource: "https://host.invalid/wrong" },
    new Error("private upstream data"),
  ])
    assert.equal(await getMcpConnectionUrl(), null);
});

test("public tool catalog covers all permissions and the complete current tool inventory", async (t) => {
  configureBackend(t);
  t.mock.method(globalThis, "fetch", async () =>
    Response.json({ resource: "https://staging.example.invalid/api/mcp" })
  );
  const html = renderToStaticMarkup(await McpGuidePage());
  const catalog = html.slice(
    html.indexOf('<h2 id="access">'),
    html.indexOf('<section aria-labelledby="writes">')
  );
  const names = [...catalog.matchAll(/<td><code>([a-z_]+)<\/code><\/td>/g)].map(
    (match) => match[1]
  );
  const skill = await readFile(
    new URL("../public/skills/mokara/SKILL.md", import.meta.url),
    "utf8"
  );
  const version = /version: "([^"]+)"/.exec(skill)?.[1];
  assert.ok(version);
  assert.ok(html.includes(`Download Mokara skill · v${version}`));
  assert.ok(html.includes("does not independently verify the figure"));
  assert.ok(html.includes("These check-ins use transactional KPI history"));
  assert.equal(names.length, 62);
  assert.equal(new Set(names).size, 62);
  for (const name of [
    "claim_agent_task",
    "read_agent_task_snapshot",
    "list_agent_task_changes",
    "list_drive_items",
    "read_drive_file",
    "create_drive_folder",
    "upload_drive_file",
    "create_task",
    "edit_steps",
    "upload_attachment",
    "delete_item",
    "list_business_kpis",
    "get_business_kpi",
    "get_business_kpi",
    "record_business_kpi_check_in",
    "publish_github_issue",
    "link_github_issue",
    "list_operations",
  ])
    assert.ok(names.includes(name), name);
  for (const scope of ["mokara:read", "mokara:write", "mokara:delete", "mokara:github"])
    assert.ok(catalog.includes(scope), scope);
  assert.ok(catalog.includes("confirm: true"));
  assert.ok(catalog.includes("request_id"));
});

test("the default rule is the same in setup, the docs and the instructions agents follow", async (t) => {
  configureBackend(t);
  t.mock.method(globalThis, "fetch", async () =>
    Response.json({ resource: "https://staging.example.invalid/api/mcp" })
  );
  const html = renderToStaticMarkup(await McpGuidePage());
  assert.ok(html.includes(DEFAULT_RULE.replaceAll("'", "&#x27;")));
  const text = await (await getSetup()).text();
  assert.ok(text.includes(DEFAULT_RULE));
  assert.ok(text.includes("--default off"));
});
