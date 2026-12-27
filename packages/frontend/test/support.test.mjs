import assert from "node:assert/strict";
import { test } from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { AppRouterContext } from "next/dist/shared/lib/app-router-context.shared-runtime.js";
import { NextRequest } from "next/server";
import { TicketForm } from "../app/ticket-form/[id]/TicketForm.tsx";
import nextConfig from "../next.config.mjs";
import { config as proxyConfig, proxy } from "../proxy.ts";
import { api } from "../lib/api.ts";
import { ticketProgress } from "../app/support-ticket/[id]/ticket-progress.ts";
import { TICKET_TOPICS } from "../components/support/ticket-topics.ts";
import { supportConversation, supportEmbed } from "../lib/support-model.ts";
import { normalizeError } from "../lib/errors.ts";
const SITE = "33333333-3333-4333-8333-333333333333";
const config = {
  site: {
    id: SITE,
    name: "Northline",
    origins: ["https://shop.example.test"],
    accent: "#6366f1",
    greeting: "Report an issue or send a request.",
  },
  protection: { required: false, site_key: null },
  available: true,
  max_file_bytes: 3 * 1024 ** 2,
  max_files: 3,
};
const renderForm = (value) =>
  renderToStaticMarkup(
    React.createElement(
      AppRouterContext.Provider,
      { value: { push: () => {}, replace: () => {} } },
      React.createElement(TicketForm, { config: value })
    )
  );
test("the ticket form opens on the four topics in the website's color, not as a chat", () => {
  const html = renderForm(config);
  for (const label of [
    "Northline",
    "How can we help?",
    "Report an issue or send a request.",
    "Step 1 of 3",
    "Report a bug",
    "Request a feature",
    "Billing",
    "Something else",
    "Powered by",
  ])
    assert.ok(html.includes(label), label);
  assert.match(html, /--ct-brand:#[0-9a-f]{6}/);
  assert.ok(!html.includes("chat"));
});
test("a paused form keeps the website's name and offers no topics", () => {
  const html = renderForm({ ...config, available: false });
  assert.ok(html.includes("We can’t take new tickets right now"));
  assert.ok(html.includes("Northline"));
  assert.ok(!html.includes("Report a bug"));
});
test("every topic is sent as a request type the API accepts", () => {
  assert.deepEqual(
    TICKET_TOPICS.map((topic) => topic.type),
    ["Report a bug", "Request a feature", "Billing", "Other"]
  );
});
test("the customer sees whose turn it is", () => {
  const at = "2026-12-20T10:00:00.000Z";
  const say = (from_customer, author) => ({
    id: author,
    author,
    from_customer,
    body: "x",
    created_at: at,
  });
  const progress = (status, messages) => ticketProgress({ ticket: { status }, messages });
  assert.equal(progress("open", []).title, "We’ve received your ticket");
  assert.equal(progress("open", []).stage, 0);
  const replied = progress("open", [say(false, "Alex"), say(true, "Nurul")]);
  assert.equal(replied.title, "Your reply was sent");
  assert.equal(replied.stage, 1);
  assert.match(progress("waiting", [say(false, "Alex")]).text, /^Alex replied/);
  assert.equal(progress("in_progress", []).stage, 1);
  assert.equal(progress("resolved", []).stage, 3);
});
test("a conversation is read to its end, and stops after the page limit", async () => {
  const asked = [];
  const load = async (cursor) => {
    asked.push(cursor);
    const page = Number(cursor ?? 0);
    return { messages: [{ id: String(page) }], next_cursor: page < 3 ? String(page + 1) : null };
  };
  const all = await supportConversation(load);
  assert.deepEqual(
    all.messages.map((m) => m.id),
    ["0", "1", "2", "3"]
  );
  assert.equal(all.next_cursor, null);
  assert.deepEqual(asked, [undefined, "1", "2", "3"]);
  const part = await supportConversation(load, undefined, 2);
  assert.equal(part.messages.length, 2);
  assert.equal(part.next_cursor, "2");
});
test("installation markup escapes attributes and uses supplied runtime URL", () => {
  const snippet = supportEmbed('https://configured.example.test/ticket-form/id?x="&y=<script>');
  assert.ok(snippet.includes("configured.example.test"));
  assert.ok(snippet.includes("&quot;"));
  assert.ok(snippet.includes("&lt;script&gt;"));
  assert.ok(snippet.includes('title="Submit a support ticket"'));
  assert.ok(!snippet.includes("mokara.my"));
});
test("frame permission is limited to configured website origins; private ticket pages stay protected", async (t) => {
  const previous = process.env.BACKEND_URL;
  process.env.BACKEND_URL = "https://backend.example.test";
  t.after(() => {
    if (previous === undefined) delete process.env.BACKEND_URL;
    else process.env.BACKEND_URL = previous;
  });
  t.mock.method(globalThis, "fetch", async (url, init) => {
    assert.ok(String(url).startsWith(process.env.BACKEND_URL));
    assert.equal(init.cache, "no-store");
    return Response.json(config);
  });
  const framed = await proxy(new NextRequest(`https://app.example.test/ticket-form/${SITE}`));
  assert.equal(framed.headers.get("X-Frame-Options"), null);
  assert.ok(
    framed.headers
      .get("Content-Security-Policy")
      .includes("frame-ancestors https://shop.example.test")
  );
  assert.equal(framed.headers.get("Referrer-Policy"), "no-referrer");
  assert.ok(framed.headers.get("X-Robots-Tag").includes("noindex"));
  const privatePage = await proxy(
    new NextRequest(`https://app.example.test/support-ticket/${SITE}`)
  );
  assert.equal(privatePage.headers.get("X-Frame-Options"), "DENY");
});
test("failed embed discovery fails closed and the team inbox requires sign in", async (t) => {
  t.mock.method(globalThis, "fetch", async () => {
    throw new Error("Private upstream failure");
  });
  const response = await proxy(new NextRequest(`https://app.example.test/ticket-form/${SITE}`));
  assert.ok(response.headers.get("Content-Security-Policy").endsWith("frame-ancestors 'none'"));
  const denied = await proxy(new NextRequest("https://app.example.test/support"));
  assert.equal(denied.status, 307);
  assert.ok(denied.headers.get("location").includes("/login?from=%2Fsupport"));
});
test("customer API sends capability only in headers and never uses browser cookies", async (t) => {
  const token = "a".repeat(43);
  let called = false;
  t.mock.method(globalThis, "fetch", async (url, init) => {
    called = true;
    assert.ok(!String(url).includes(token));
    assert.equal(init.credentials, "omit");
    assert.equal(init.headers.Authorization, `Bearer ${token}`);
    return Response.json({
      ticket: {
        id: SITE,
        reference: "MK-TEST",
        subject: "Invoice",
        details: "Request",
        status: "open",
        created_at: "2026-10-17",
      },
      site_name: "Northline",
      site_accent: "#0f766e",
      site_button_text_color: null,
      messages: [],
      attachments: [],
      next_cursor: null,
    });
  });
  const data = await api.publicSupportTicket(SITE, token);
  assert.equal(data.ticket.status, "open");
  assert.ok(called);
});
test("support errors remain in the unified error path and do not redirect customers to login", () => {
  for (const code of ["support_access", "support_limit", "support_conflict", "support_unavailable"])
    assert.notEqual(
      normalizeError({ error: code, message: "Ticket unavailable", status: 403 }).action,
      "redirect"
    );
});

test("existing mDrive PDF preview framing remains same-origin", async () => {
  const frame = (rules, source) =>
    rules
      .find((rule) => rule.source === source)
      .headers.find((header) => header.key === "X-Frame-Options").value;
  const rules = await nextConfig.headers();
  const sources = rules.map((rule) => rule.source);
  const preview = "/api/teams/:teamId/files/:id/preview";
  assert.equal(frame(rules, "/api/:path*"), "DENY");
  assert.equal(frame(rules, preview), "SAMEORIGIN");
  assert.ok(sources.indexOf(preview) > sources.indexOf("/api/:path*")); // the last match wins
});
test("API calls skip the page proxy, which would cut uploads at 10 MB", () => {
  const matches = (path) => new RegExp(`^${proxyConfig.matcher[0]}$`).test(path);
  for (const path of ["/api/teams/team/files", "/api/tasks/task/attachments"])
    assert.equal(matches(path), false, path);
  for (const path of ["/", "/tasks", "/apix", `/ticket-form/${SITE}`])
    assert.equal(matches(path), true, path);
});
