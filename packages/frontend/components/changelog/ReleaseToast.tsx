"use client";

import { useEffect } from "react";
import { LineIcon } from "@/components/LineIcon";
import type { Release } from "@/lib/changelog";
import { scheduleNoticeDismissal } from "./release-notice-timing";

export function ReleaseToast({
  release,
  more,
  onOpen,
  onDismiss,
}: {
  release: Release;
  /** Other releases this person hasn't read. */
  more: number;
  onOpen: () => void;
  onDismiss: () => void;
}) {
  // The requested 30-second timeout synchronizes with the browser clock. It
  // controls notice lifetime, not animation; unmounting cancels the timer.
  useEffect(() => scheduleNoticeDismissal(onDismiss), [onDismiss]);
  return (
    <aside className="release-toast" aria-label="New Mokara update">
      <div>
        <b>{release.title}</b>
        <p>
          {more
            ? `And ${more} more update${more === 1 ? "" : "s"} you haven't read.`
            : release.summary}
        </p>
        <button type="button" className="app-button" aria-haspopup="dialog" onClick={onOpen}>
          See what&apos;s new
        </button>
      </div>
      <button
        type="button"
        className="release-close"
        aria-label="Dismiss release notice"
        onClick={onDismiss}
      >
        <LineIcon name="close" size={18} />
      </button>
    </aside>
  );
}
