import { TICKET_STATUSES } from "@mokara/shared/options";
import type { SupportTicket } from "@/lib/support-types";

export type TicketView = "open" | "resolved";
export type TicketPage = { tickets: SupportTicket[]; next_cursor: string | null };
/** `null` means everything is loaded; `deep` that older pages were asked for. */
export type ViewCursor = { next: string | null; deep: boolean };
export type Tickets = { rows: SupportTicket[]; cursors: Record<TicketView, ViewCursor> };

export const OPEN_STATUSES = TICKET_STATUSES.filter((status) => status !== "resolved");
/** The status circle each one shows. */
export const STATUS_MARK = {
  open: "todo",
  in_progress: "in_progress",
  waiting: "waiting",
  resolved: "done",
} as const;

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
