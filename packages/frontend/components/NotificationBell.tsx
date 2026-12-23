"use client";

import { openNotificationCenter, useNotifications } from "@/lib/notifications";

// The header bell (PRD-05): the badge shows the unread count and clicking
// opens the notification drawer. PageHeader renders it on every app page.

export function NotificationBell() {
  const unread = useNotifications().unread;

  return (
    <button
      type="button"
      aria-label={`Notifications${unread > 0 ? `, ${unread} unread` : ""}`}
      data-tour="notifications-bell"
      onClick={openNotificationCenter}
      className="app-icon-button"
    >
      <svg
        width="19"
        height="19"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M6 16v-5.5a6 6 0 0 1 12 0V16l1.5 2h-15zM10 21h4" />
      </svg>
      {unread > 0 && <b>{unread > 9 ? "9+" : unread}</b>}
    </button>
  );
}
