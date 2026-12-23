import { test } from "node:test";
import assert from "node:assert/strict";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  changelogSchema,
  firstRead,
  hasNewRelease,
  isDismissedReleases,
  isReadReleases,
  unreadReleases,
} from "../lib/changelog.ts";
import { ReleaseNote, ReleaseNotes } from "../components/changelog/ReleaseNotes.tsx";
import { api } from "../lib/api.ts";
const feed = {
  releases: [
    {
      version: "0.2.18",
      date: "2026-10-29",
      title: "<script>unsafe</script>",
      summary: "A product update",
      changes: [{ title: "Ready for agent", body: "You choose which tasks an agent may run." }],
    },
  ],
};
test("dismissal is scoped to the account and exact version", () => {
  assert.equal(hasNewRelease({}, "alice", "0.2.18"), true);
  assert.equal(hasNewRelease({ alice: "0.2.18" }, "alice", "0.2.18"), false);
  assert.equal(hasNewRelease({ alice: "0.2.18" }, "bob", "0.2.18"), true);
  assert.equal(hasNewRelease({ alice: "0.2.17" }, "alice", "0.2.18"), true);
  assert.equal(hasNewRelease({}, "constructor", "0.2.18"), true);
  for (const v of [null, [], "version", { alice: 18 }]) assert.equal(isDismissedReleases(v), false);
  assert.equal(isDismissedReleases({ alice: "0.2.18" }), true);
});
test("contract validates and renders escaped notes", () => {
  assert.equal(changelogSchema.safeParse(feed).success, true);
  assert.equal(changelogSchema.safeParse({ releases: [{}] }).success, false);
  assert.equal(
    changelogSchema.safeParse({ releases: [{ ...feed.releases[0], date: "2026-02-31" }] }).success,
    false
  );
  const html = renderToStaticMarkup(
    React.createElement(ReleaseNotes, { ...feed, unread: [], onRead: () => {} })
  );
  assert.match(html, /&lt;script&gt;unsafe&lt;\/script&gt;/);
  assert.match(html, /dateTime="2026-10-29"/);
  assert.match(html, /Ready for agent/);
  assert.doesNotMatch(html, /<script>/);
});
test("client uses existing transport and rejects malformed success", async () => {
  const original = globalThis.fetch;
  try {
    globalThis.fetch = async (url) => {
      assert.equal(url, "/api/changelog");
      return Response.json(feed);
    };
    assert.deepEqual(await api.changelog(), feed);
    globalThis.fetch = async () => Response.json({ releases: [{}] });
    await assert.rejects(api.changelog());
  } finally {
    globalThis.fetch = original;
  }
});

test("release popup is compact, opens a dialog and has a separate close action", async () => {
  const { ReleaseToast } = await import("../components/changelog/ReleaseToast.tsx");
  const html = renderToStaticMarkup(
    React.createElement(ReleaseToast, {
      release: feed.releases[0],
      more: 2,
      onOpen: () => {},
      onDismiss: () => {},
    })
  );
  assert.match(html, /class="release-toast"/);
  assert.match(html, /aria-haspopup="dialog"/);
  assert.match(html, /aria-label="Dismiss release notice"/);
  assert.match(html, /See what&#x27;s new/);
  assert.match(html, /And 2 more updates you haven&#x27;t read\./);
  assert.doesNotMatch(html, /You choose which tasks/);
});
test("ignored popup hides after 30 seconds and unmount cancels its timer", async (t) => {
  const { scheduleNoticeDismissal } =
    await import("../components/changelog/release-notice-timing.ts");
  t.mock.timers.enable({ apis: ["setTimeout"] });
  let dismissed = 0;
  scheduleNoticeDismissal(() => {
    dismissed += 1;
  });
  t.mock.timers.tick(29_999);
  assert.equal(dismissed, 0);
  t.mock.timers.tick(1);
  assert.equal(dismissed, 1);
  const cancel = scheduleNoticeDismissal(() => {
    dismissed += 1;
  });
  cancel();
  t.mock.timers.tick(30_000);
  assert.equal(dismissed, 1);
});

test("history lists every release and opens the newest", async () => {
  const { releases } = await import("../../backend/src/routes/changelog.ts");
  assert.equal(changelogSchema.safeParse({ releases }).success, true);
  const html = renderToStaticMarkup(
    React.createElement(ReleaseNotes, {
      releases,
      unread: [releases[1].version],
      onRead: () => {},
    })
  );
  assert.equal((html.match(/, version /g) ?? []).length, releases.length + 1);
  assert.equal((html.match(/<article /g) ?? []).length, 1);
  assert.equal((html.match(/aria-current="true"/g) ?? []).length, 1);
  assert.equal((html.match(/Not read yet/g) ?? []).length, 1);
  assert.match(html, /<h3>December 2026<\/h3>/);
});

test("a release has its picture, or a cover when it has none", () => {
  const draw = (version, changes = 1) =>
    renderToStaticMarkup(
      React.createElement(ReleaseNote, {
        release: {
          ...feed.releases[0],
          version,
          changes: Array.from({ length: changes }, (_, at) => ({ title: `T${at}`, body: "B" })),
        },
      })
    );
  assert.match(draw("0.2.29", 3), /release-picture/);
  assert.doesNotMatch(draw("0.2.29", 3), /release-cover/);
  assert.match(draw("0.2.28", 2), /release-cover/);
  assert.doesNotMatch(draw("0.2.28", 2), /is-odd/);
  assert.match(draw("0.2.28", 3), /is-odd/);
});

test("unread releases are newer, later than joining and not opened", () => {
  const releases = ["0.2.10", "0.2.9", "0.2.8", "0.2.7"].map((version, at) => ({
    ...feed.releases[0],
    version,
    date: `2026-12-${20 - at}`,
  }));
  const unread = (record, joined = "2026-01-01T00:00:00Z") =>
    unreadReleases(releases, record, joined);
  assert.deepEqual(unread({ since: "0.2.8", read: [] }), ["0.2.10", "0.2.9"]);
  assert.deepEqual(unread({ since: "0.2.8", read: ["0.2.10"] }), ["0.2.9"]);
  assert.deepEqual(unread({ since: "0.2.7", read: [] }, "2026-12-19T10:00:00Z"), ["0.2.10"]);
  // Nothing saved: only the newest is unread, whatever the account's age.
  assert.deepEqual(unread(firstRead(releases, undefined)), ["0.2.10"]);
  assert.deepEqual(unread(firstRead(releases, "0.2.7")), ["0.2.10", "0.2.9", "0.2.8"]);
  assert.equal(isReadReleases({ alice: { since: "0.2.8", read: ["0.2.9"] } }), true);
  for (const value of [null, { alice: "0.2.8" }, { alice: { since: "0.2.8" } }])
    assert.equal(isReadReleases(value), false);
});
