// The heading row every app page renders: the page name, an optional count,
// the notification bell, and the page's own actions after it. On phones the
// menu button sits in this row too; AppShell renders it, so pages that are
// still loading have it as well.
import type { ReactNode } from "react";
import { NotificationBell } from "@/components/NotificationBell";

export function PageHeader({
  lead,
  children,
  note,
  ornament,
  actions,
}: {
  /** A picture before the name. */
  lead?: ReactNode;
  children: ReactNode;
  note?: string;
  /** Drawn in the free space after the name. */
  ornament?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <header className="page-header">
      {lead}
      <h1>
        {children}
        {note && <span>{note}</span>}
      </h1>
      {ornament}
      <NotificationBell />
      {actions}
    </header>
  );
}
