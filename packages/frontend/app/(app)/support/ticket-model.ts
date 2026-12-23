import type { SupportTicket } from "@/lib/support-types";
import { supportDay } from "@/lib/support-model";

export type TicketStatus = SupportTicket["status"];
export type TicketView = "open" | "resolved";
export type TicketPage = { tickets: SupportTicket[]; next_cursor: string | null };
/** `null` means everything is loaded; `deep` that older pages were asked for. */
export type ViewCursor = { next: string | null; deep: boolean };
export type Tickets = { rows: SupportTicket[]; cursors: Record<TicketView, ViewCursor> };

export const STATUS_LABEL: Record<TicketStatus, string> = {
  open: "Open",
  in_progress: "In progress",
  waiting: "Waiting for customer",
  resolved: "Resolved",
};
export const TICKET_STATUSES: TicketStatus[] = ["open", "in_progress", "waiting", "resolved"];
export const OPEN_STATUSES: TicketStatus[] = ["open", "in_progress", "waiting"];
/** The status circle each one shows. */
export const STATUS_MARK = {
  open: "todo",
  in_progress: "in_progress",
  waiting: "waiting",
  resolved: "done",
} as const;
export const PRIORITIES: SupportTicket["priority"][] = ["high", "medium", "low"];
export const PRIORITY_LABEL = { high: "High", medium: "Medium", low: "Low" } as const;

export const NO_TICKETS: Tickets = {
  rows: [],
  cursors: { open: { next: null, deep: false }, resolved: { next: null, deep: false } },
};
export const viewOf = (ticket: SupportTicket): TicketView =>
  ticket.status === "resolved" ? "resolved" : "open";

/** Puts a fresh first page over what is loaded. Pages run newest first, so a
 * ticket that should be on this one and isn't has left the view. */
export function mergeFirstPage(current: Tickets, view: TicketView, page: TicketPage): Tickets {
  const oldest = page.next_cursor ? page.tickets.at(-1)?.created_at : undefined;
  const fresh = new Set(page.tickets.map((ticket) => ticket.id));
  const cursor = current.cursors[view];
  return {
    rows: [
      ...page.tickets,
      ...current.rows.filter(
        (ticket) =>
          !fresh.has(ticket.id) &&
          (viewOf(ticket) !== view || (oldest !== undefined && ticket.created_at <= oldest))
      ),
    ],
    cursors: {
      ...current.cursors,
      [view]: page.next_cursor && cursor.deep ? cursor : { next: page.next_cursor, deep: false },
    },
  };
}
export function addOlderPage(current: Tickets, view: TicketView, page: TicketPage): Tickets {
  const known = new Set(current.rows.map((ticket) => ticket.id));
  return {
    rows: [...current.rows, ...page.tickets.filter((ticket) => !known.has(ticket.id))],
    cursors: { ...current.cursors, [view]: { next: page.next_cursor, deep: true } },
  };
}

export function findTickets(rows: SupportTicket[], text: string, siteId: string | null) {
  const wanted = text.trim().toLowerCase();
  return rows
    .filter(
      (ticket) =>
        (!siteId || ticket.site_id === siteId) &&
        `${ticket.reference} ${ticket.subject} ${ticket.customer_name} ${ticket.customer_email}`
          .toLowerCase()
          .includes(wanted)
    )
    .sort((a, b) => b.updated_at.localeCompare(a.updated_at));
}

/** "12m", "5h", "Yesterday", "3d", then the date. */
export function shortAge(iso: string, now: number) {
  const minutes = Math.floor((now - new Date(iso).getTime()) / 60_000);
  if (minutes < 1) return "Now";
  if (minutes < 60) return `${minutes}m`;
  const day = supportDay(iso, new Date(now));
  if (day === "Today") return `${Math.floor(minutes / 60)}h`;
  if (day === "Yesterday") return day;
  const days = Math.ceil(minutes / 1440);
  return days < 7 ? `${days}d` : day;
}
