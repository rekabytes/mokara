"use client";

import { useAtom, useAtomValue, useSetAtom } from "jotai";
import { useCallback, useState, type ReactNode } from "react";
import { normalizeError } from "@/lib/errors";
import {
  firstRead,
  hasNewRelease,
  releasedAfterJoining,
  unreadReleases,
  type Release,
} from "@/lib/changelog";
import { ErrorBanner } from "@/components/ErrorBanner";
import { LineIcon } from "@/components/LineIcon";
import { useAsyncError } from "@/hooks/useAsyncError";
import { ReleaseNotes } from "./ReleaseNotes";
import { ReleaseToast } from "./ReleaseToast";
import {
  dismissedReleaseAtom,
  readReleasesAtom,
  releaseOpenAtom,
  releaseResourceAtom,
  releaseViewAtom,
} from "./changelog-state";

const NO_RELEASES: Release[] = [];

export function ReleaseNotice({ userId, joinedAt }: { userId: string; joinedAt: string }) {
  const state = useAtomValue(releaseViewAtom);
  const refresh = useSetAtom(releaseResourceAtom);
  const [open, setOpen] = useAtom(releaseOpenAtom);
  const [dismissed, setDismissed] = useAtom(dismissedReleaseAtom);
  const [reads, setReads] = useAtom(readReleasesAtom);
  const [hidden, setHidden] = useState<string | null>(null);
  // Opened since the page loaded, so a dot goes even when saving fails.
  const [opened, setOpened] = useState<string[]>([]);
  const { run, error } = useAsyncError();
  const releases = state.state === "hasData" ? (state.data?.releases ?? NO_RELEASES) : NO_RELEASES;
  const latest = releases.at(0);
  const version = latest?.version;
  const key = version ? `${userId}:${version}` : null;
  const closedNotice = Object.hasOwn(dismissed, userId) ? dismissed[userId] : undefined;
  const saved = Object.hasOwn(reads, userId) ? reads[userId] : undefined;
  const unread = unreadReleases(
    releases,
    saved ?? firstRead(releases, closedNotice),
    joinedAt
  ).filter((entry) => !opened.includes(entry));

  /** Closes the notice for good and records what was read. */
  const save = useCallback(
    (read: string[]) => {
      if (!key || !version) return;
      setHidden(key);
      void run(
        async () => {
          // Closing the notice moves the point that `firstRead` starts from, so
          // the reading record is saved with it.
          setReads((values) => {
            const before = Object.hasOwn(values, userId)
              ? values[userId]
              : firstRead(releases, closedNotice);
            const next = { ...before, read: [...new Set([...before.read, ...read])] };
            const done = !unreadReleases(releases, next, joinedAt).length;
            return { ...values, [userId]: done ? { since: version, read: [] } : next };
          });
          setDismissed((values) => ({ ...values, [userId]: version }));
        },
        {
          fallback:
            "Your browser couldn't save this preference. The notice may return after reloading.",
        }
      );
    },
    [key, version, userId, joinedAt, releases, closedNotice, run, setDismissed, setReads]
  );
  const dismiss = useCallback(() => save([]), [save]);
  const markRead = (entry: string) => {
    setOpened((values) => [...values, entry]);
    save([entry]);
  };
  const close = () => {
    setOpen(false);
    // The window opens on the newest release.
    if (version) markRead(version);
  };
  const showToast =
    latest &&
    key &&
    !open &&
    hidden !== key &&
    releasedAfterJoining(latest, joinedAt) &&
    hasNewRelease(dismissed, userId, latest.version);
  return (
    <>
      {showToast && (
        <ReleaseToast
          key={key}
          release={latest}
          more={unread.filter((entry) => entry !== version).length}
          onOpen={() => setOpen(true)}
          onDismiss={dismiss}
        />
      )}
      {open && (
        <ReleaseDialog onClose={close}>
          {releases.length ? (
            <ReleaseNotes
              releases={releases}
              unread={unread.filter((entry) => entry !== version)}
              onRead={markRead}
            />
          ) : (
            <div className="release-state">
              <h2>What&apos;s new</h2>
              {state.state === "loading" ? (
                <p role="status">Loading updates…</p>
              ) : state.state === "hasError" ? (
                <>
                  <ErrorBanner
                    message={normalizeError(state.error, "Couldn't load the updates.").message}
                  />
                  <button type="button" className="app-button is-quiet" onClick={() => refresh()}>
                    Try again
                  </button>
                </>
              ) : (
                <p>No updates yet.</p>
              )}
            </div>
          )}
          {error && (
            <div className="release-error">
              <ErrorBanner message={error.message} />
            </div>
          )}
        </ReleaseDialog>
      )}
    </>
  );
}

function ReleaseDialog({ children, onClose }: { children: ReactNode; onClose: () => void }) {
  // Native dialog owns the top layer, background inertness and focus restoration.
  // A callback ref synchronizes that browser API for exactly this mounted dialog.
  const showDialog = useCallback((node: HTMLDialogElement | null) => {
    if (!node) return;
    const opener = document.activeElement;
    if (!node.open) node.showModal();
    // The open release in the list, or on a phone the way back to the list.
    // Whichever is hidden ignores this.
    for (const start of node.querySelectorAll<HTMLElement>(".release-back, [aria-current]"))
      start.focus({ preventScroll: true });
    return () => {
      node.close();
      if (opener instanceof HTMLElement && opener.isConnected)
        opener.focus({ preventScroll: true });
      else document.getElementById("release-notes-trigger")?.focus({ preventScroll: true });
    };
  }, []);
  return (
    <dialog
      ref={showDialog}
      className="release-modal"
      aria-label="What's new"
      aria-modal="true"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      {children}
      <button type="button" className="release-close" aria-label="Close updates" onClick={onClose}>
        <LineIcon name="close" size={18} weight={2} />
      </button>
    </dialog>
  );
}

/** The account menu's release notes item, with the current version beside it. */
export function ReleaseNotesButton({
  onOpen,
  children,
}: {
  onOpen: () => void;
  children: ReactNode;
}) {
  const setOpen = useSetAtom(releaseOpenAtom);
  const state = useAtomValue(releaseViewAtom);
  const version = state.state === "hasData" ? state.data?.releases[0]?.version : undefined;
  return (
    <button
      type="button"
      aria-haspopup="dialog"
      onClick={() => {
        setOpen(true);
        onOpen();
      }}
    >
      {children}
      What&apos;s new
      {version && <small>{version}</small>}
    </button>
  );
}
