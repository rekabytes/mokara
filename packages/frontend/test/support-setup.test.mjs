import assert from "node:assert/strict";
import { test } from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { AppRouterContext } from "next/dist/shared/lib/app-router-context.shared-runtime.js";
import { TicketCard, TicketStart } from "../components/support/TicketCard.tsx";
import { SupportEmpty } from "../app/(app)/support/SupportEmpty.tsx";
import { WebsiteDialog } from "../app/(app)/support/WebsiteDialog.tsx";
import { WebsiteList } from "../app/(app)/support/WebsiteList.tsx";
import { WebsitePanel } from "../app/(app)/support/WebsitePanel.tsx";
import {
  addOlderPage,
  findTickets,
  mergeFirstPage,
  NO_TICKETS,
  shortAge,
} from "../app/(app)/support/ticket-model.ts";
import {
  hexColor,
  siteDraft,
  websiteAddress,
  websiteAddresses,
  websiteDraft,
  websitePayload,
} from "../app/(app)/support/website-model.ts";
import { supportButtonStyle, supportContrastRatio } from "../lib/support-model.ts";

const site = {
  id: "site",
  name: "Northline",
  origins: ["https://shop.example.test", "https://www.shop.example.test"],
  accent: "#15803d",
  greeting: "Tell us what happened.",
  enabled: false,
  form_url: "https://configured.example.test/ticket-form/site",
};
const nothing = () => {};
const render = (element) =>
  renderToStaticMarkup(
    React.createElement(AppRouterContext.Provider, { value: { replace: nothing } }, element)
  );
const dialog = (value) =>
  render(
    React.createElement(WebsiteDialog, {
      teamId: "team",
      site: value,
      onSaved: nothing,
      onClose: nothing,
    })
  );

test("a new website starts with safe defaults and editing keeps what was saved", () => {
  const empty = websiteDraft(null);
  assert.equal(empty.name, "");
  assert.equal(empty.addresses, "");
  assert.equal(empty.accent, "#6366F1");
  assert.equal(empty.enabled, true);
  assert.equal(websitePayload(empty), null);
  assert.deepEqual(websitePayload(websiteDraft(site)), {
    name: site.name,
    origins: site.origins,
    accent: site.accent,
    button_text_color: null,
    greeting: site.greeting,
    enabled: false,
  });
  assert.deepEqual(siteDraft(site, { enabled: true }).origins, site.origins);
  assert.equal(siteDraft(site, { enabled: true }).enabled, true);
});
test("an unfinished color code can't be saved", () => {
  for (const value of ["#", "#abc", "#12345g", "red", ""]) assert.equal(hexColor(value), null);
  assert.equal(hexColor("#A1B2C3"), "#a1b2c3");
  assert.equal(websitePayload({ ...websiteDraft(site), accent: "#15803" }), null);
});
test("addresses are cut to what the form can open on, and bad ones are refused", () => {
  assert.equal(websiteAddress("https://shop.example.test/help?x=1"), "https://shop.example.test");
  assert.equal(websiteAddress("shop.example.test/"), "https://shop.example.test");
  assert.equal(websiteAddress("http://localhost:3000"), "http://localhost:3000");
  for (const wrong of [
    "http://shop.example.test",
    "https://name:secret@shop.example.test",
    "https://*.shop.example.test",
    "javascript:alert(1)",
    "shop",
    "https://",
  ])
    assert.equal(websiteAddress(wrong), null, wrong);
  const { origins, wrong } = websiteAddresses(
    "https://a.example.test/x\nhttps://a.example.test\nnope"
  );
  assert.deepEqual(origins, ["https://a.example.test"]);
  assert.equal(wrong, "nope");
  assert.equal(websitePayload({ ...websiteDraft(site), addresses: "https://a.test\nnope" }), null);
});
test("the preview draws the real first step, escapes its text and shows a paused form", () => {
  const preview = (change) => {
    const brand = { ...site, ...change };
    return renderToStaticMarkup(
      React.createElement(
        TicketCard,
        { brand },
        React.createElement(TicketStart, {
          brand,
          greeting: brand.greeting,
          available: brand.enabled,
        })
      )
    );
  };
  const paused = preview({});
  assert.ok(paused.includes("We can’t take new tickets right now"));
  assert.match(paused, /--ct-brand:#15803d/);
  const open = preview({ name: "<script>not code</script>", enabled: true });
  assert.ok(open.includes("&lt;script&gt;"));
  assert.ok(open.includes("Tell us what happened."));
  assert.ok(open.includes("Report a bug"));
  assert.doesNotMatch(open, /<form|<input/);
});
test("the website dialog holds only its own fields and an inert preview", () => {
  const html = dialog(null);
  for (const name of ["name", "origins", "greeting", "accent"])
    assert.ok(html.includes(`name="${name}"`), name);
  assert.ok(!html.includes('name="subject"'));
  assert.match(html, /inert=""/);
  assert.ok(html.includes("Text on your color"));
  assert.ok(!html.includes("mokara.my"));
  assert.match(html, /<button class="app-button" disabled="">Add website/);
  assert.match(dialog(site), /<button class="app-button">Save website/);
});
test("a saved website shows its code and says copying is not the last step", () => {
  const panel = (owner) =>
    render(
      React.createElement(WebsitePanel, {
        site,
        owner,
        onEdit: nothing,
        onToggle: nothing,
        onClose: nothing,
      })
    );
  const html = panel(true);
  assert.ok(html.includes("configured.example.test/ticket-form/site"));
  assert.ok(html.includes("Copy code"));
  assert.ok(html.includes("Then send a test ticket"));
  assert.match(html, /role="switch" aria-checked="false"/);
  const member = panel(false);
  assert.ok(!member.includes("Edit website"));
  assert.ok(!member.includes('role="switch"'));
  const list = render(
    React.createElement(WebsiteList, {
      sites: [site],
      owner: true,
      onOpen: nothing,
      onEdit: nothing,
      onToggle: nothing,
    })
  );
  assert.ok(list.includes("shop.example.test, www.shop.example.test"));
  assert.ok(list.includes("Paused"));
});
test("an empty inbox says what this person can do about it", () => {
  const empty = (change) =>
    render(
      React.createElement(SupportEmpty, {
        owner: true,
        free: false,
        canAdd: true,
        full: false,
        onAdd: nothing,
        ...change,
      })
    );
  assert.ok(empty({}).includes("Paste the form into your Help page"));
  assert.ok(empty({ free: true }).includes("Ticket forms start on Starter"));
  const member = empty({ owner: false, ownerName: "Alex Tan" });
  assert.ok(member.includes("Ask Alex Tan, who owns this workspace,"));
  assert.ok(!member.includes("Add website"));
});

const ticket = (id, day, status = "open", change = {}) => ({
  id,
  reference: `MK-${id}`,
  site_id: "site",
  subject: `Subject ${id}`,
  customer_name: "Nurul",
  customer_email: "n@example.test",
  status,
  created_at: `2026-12-${day}T10:00:00.000Z`,
  updated_at: `2026-12-${day}T10:00:00.000Z`,
  ...change,
});
const ids = (tickets) => tickets.rows.map((row) => row.id).sort();
test("a fresh first page drops tickets that left the view and keeps older ones", () => {
  let tickets = mergeFirstPage(NO_TICKETS, "open", {
    tickets: [ticket("c", 20), ticket("b", 18)],
    next_cursor: "older",
  });
  tickets = addOlderPage(tickets, "open", { tickets: [ticket("a", 10)], next_cursor: "oldest" });
  assert.deepEqual(ids(tickets), ["a", "b", "c"]);
  assert.deepEqual(tickets.cursors.open, { next: "oldest", deep: true });
  // "c" was resolved by someone else, "d" is new.
  tickets = mergeFirstPage(tickets, "open", {
    tickets: [ticket("d", 21), ticket("b", 18)],
    next_cursor: "older",
  });
  assert.deepEqual(ids(tickets), ["a", "b", "d"]);
  assert.equal(tickets.cursors.open.next, "oldest");
  tickets = mergeFirstPage(tickets, "resolved", {
    tickets: [ticket("c", 20, "resolved")],
    next_cursor: null,
  });
  assert.deepEqual(ids(tickets), ["a", "b", "c", "d"]);
  // Reopened: the open page wins over the row the resolved view still holds.
  tickets = mergeFirstPage(tickets, "open", { tickets: [ticket("c", 20)], next_cursor: null });
  assert.deepEqual(ids(tickets), ["c"]);
  assert.equal(tickets.rows[0].status, "open");
});
test("search covers the person, subject and reference, newest activity first", () => {
  const rows = [
    ticket("a", 10, "open", { updated_at: "2026-12-22T10:00:00.000Z" }),
    ticket("b", 18, "open", { site_id: "other", customer_name: "Sam" }),
  ];
  assert.deepEqual(
    findTickets(rows, "", null).map((row) => row.id),
    ["a", "b"]
  );
  assert.deepEqual(
    findTickets(rows, " sam ", null).map((row) => row.id),
    ["b"]
  );
  assert.deepEqual(
    findTickets(rows, "mk-a", null).map((row) => row.id),
    ["a"]
  );
  assert.deepEqual(
    findTickets(rows, "", "other").map((row) => row.id),
    ["b"]
  );
});
test("row ages stay short", () => {
  const now = new Date(2026, 11, 23, 12).getTime();
  const ago = (minutes) => shortAge(new Date(now - minutes * 60_000).toISOString(), now);
  assert.equal(ago(0), "Now");
  assert.equal(ago(12), "12m");
  assert.equal(ago(130), "2h");
  assert.equal(ago(24 * 60), "Yesterday");
  assert.equal(ago(3 * 24 * 60), "3d");
  assert.equal(ago(10 * 24 * 60), "Dec 13");
});

test("white customer-button text retains at least 4.5:1 contrast for light and dark brand colors", () => {
  for (const color of [
    "#6366f1",
    "#2563eb",
    "#15803d",
    "#475569",
    "#ffffff",
    "#ffff00",
    "#000000",
  ]) {
    const style = supportButtonStyle(color);
    assert.equal(style.color, "#ffffff");
    const rgb = [1, 3, 5].map(
      (i) => Number.parseInt(style.backgroundColor.slice(i, i + 2), 16) / 255
    );
    const linear = rgb.map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    const luminance = linear[0] * 0.2126 + linear[1] * 0.7152 + linear[2] * 0.0722;
    assert.ok(1.05 / (luminance + 0.05) >= 4.5, color);
  }
});

test("a custom text color is saved and used exactly", () => {
  const saved = { ...site, button_text_color: "#ffffff" };
  assert.equal(websitePayload(websiteDraft(saved)).button_text_color, "#ffffff");
  assert.deepEqual(supportButtonStyle("#ffffff", "#0f172a"), {
    backgroundColor: "#ffffff",
    color: "#0f172a",
  });
  assert.equal(supportContrastRatio("#ffffff", "#ffffff"), 1);
  assert.ok(dialog({ ...saved, accent: "#ffffff" }).includes("hard to read on your color"));
  assert.ok(!dialog(saved).includes("hard to read on your color"));
  assert.ok(dialog({ ...site, button_text_color: "#000000" }).includes("#000000"));
});
