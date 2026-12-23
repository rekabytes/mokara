"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import type { User } from "@/lib/api";
import { signOutServer } from "@/lib/session";
import { popoverVariants } from "@/lib/motion";
import { useAsyncError } from "@/hooks/useAsyncError";
import { ReleaseNotesButton } from "./changelog/ReleaseNotice";
import { ErrorBanner } from "./ErrorBanner";

// The account row at the bottom of the sidebar. Settings, release notes and
// log out live in its menu so the sidebar only lists places to go.
export function AccountMenu({ user, onLeave }: { user: User; onLeave: () => void }) {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const { error, run, clearError } = useAsyncError();
  const pending = useRef(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const handle = user.display_name || user.username;

  async function logOut() {
    // Deliberate sign-out: endpoint, then a hard exit to the front door. No
    // client transition: flipping the shared atom here would race AppShell's
    // expiry redirect during it (the "Rendered more hooks" rollback,
    // 2026-09-04).
    if (pending.current) return;
    pending.current = true;
    clearError();
    setLoggingOut(true);
    const result = await run(signOutServer, { fallback: "Couldn't sign out. Try again." });
    pending.current = false;
    setLoggingOut(false);
    if (result !== null) window.location.assign("/");
  }

  return (
    <div
      className="rail-account"
      onKeyDown={(event) => {
        if (event.key !== "Escape" || !open) return;
        event.preventDefault();
        event.stopPropagation();
        setOpen(false);
        trigger.current?.focus();
      }}
    >
      {open && (
        <button
          type="button"
          tabIndex={-1}
          aria-label="Close account menu"
          onClick={() => setOpen(false)}
          className="rail-shield"
        />
      )}
      <AnimatePresence>
        {open && (
          <motion.div
            key="account-menu"
            variants={popoverVariants}
            initial="hidden"
            animate="visible"
            exit="hidden"
            className="rail-menu"
          >
            <Link href="/settings" onClick={() => setOpen(false)}>
              <MenuIcon d="M8 8a4 4 0 1 0 8 0 4 4 0 1 0-8 0M4.5 20.5c.8-4 3.8-6 7.5-6s6.7 2 7.5 6" />
              Settings
            </Link>
            <ReleaseNotesButton
              onOpen={() => {
                setOpen(false);
                onLeave();
              }}
            >
              <MenuIcon d="M12 3l2.2 6.8L21 12l-6.8 2.2L12 21l-2.2-6.8L3 12l6.8-2.2z" />
            </ReleaseNotesButton>
            <hr />
            <button type="button" disabled={loggingOut} onClick={() => void logOut()}>
              <MenuIcon d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" />
              {loggingOut ? "Signing out…" : "Log out"}
            </button>
            <ErrorBanner message={error?.message} />
          </motion.div>
        )}
      </AnimatePresence>
      {/* The release dialog returns focus here: its opener is a menu item that
          is gone by the time the dialog closes. */}
      <button
        ref={trigger}
        id="release-notes-trigger"
        type="button"
        className="rail-button"
        aria-label={`Account menu for ${handle}`}
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        <span className="rail-tile is-person" aria-hidden="true">
          {handle.slice(0, 1).toUpperCase()}
        </span>
        <span>
          <b>{handle}</b>
          <small>@{user.username}</small>
        </span>
        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="m8 10 4-4 4 4M8 14l4 4 4-4" />
        </svg>
      </button>
    </div>
  );
}

function MenuIcon({ d }: { d: string }) {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="shrink-0"
    >
      <path d={d} />
    </svg>
  );
}
