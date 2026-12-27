"use client";
import { PRIORITY_LABELS, TICKET_STATUS_LABELS } from "@mokara/shared/options";
import { timeAgo } from "@mokara/shared/format";
import { useState } from "react";
import { Avatar } from "@/components/Avatar";
import { LineIcon } from "@/components/LineIcon";
import { PriorityBars } from "@/components/PriorityBars";
import type { TeamMember } from "@/lib/api";
import { cn } from "@/lib/cn";
import { supportInitial } from "@/lib/support-model";
import type { TicketStatus } from "@mokara/shared/options";
import type { SupportSite, SupportTicket } from "@/lib/support-types";
import { OPEN_STATUSES, type TicketView } from "./ticket-model";

export function TicketList({
  view,
  tickets,
  loaded,
  filtered,
  first,
  members,
  openId,
  now,
  more,
  loading,
  onOlder,
  onOpen,
  onSite,
}: {
  view: TicketView;
  tickets: SupportTicket[];
  /** How many of this view are loaded, before searching. */
  loaded: number;
  filtered: boolean;
  /** The website to try out, while no ticket has arrived at all. */
  first?: SupportSite;
  members: TeamMember[];
  openId?: string;
  now: number;
  /** Older tickets are still on the server. */
  more: boolean;
  loading: boolean;
  onOlder: () => void;
  onOpen: (id: string) => void;
  onSite: (id: string) => void;
}) {
  const [closed, setClosed] = useState<TicketStatus[]>([]);
  const rows = (list: SupportTicket[]) => (
    <ul>
      {list.map((ticket) => (
        <TicketRow
          key={ticket.id}
          ticket={ticket}
          assignee={members.find((member) => member.user_id === ticket.assignee_id)}
          open={ticket.id === openId}
          now={now}
          onOpen={() => onOpen(ticket.id)}
        />
      ))}
    </ul>
  );
  return (
    <>
      {tickets.length === 0 ? (
        first ? (
          <div className="work-none">
            <h2>No tickets yet</h2>
            <p>Your form is ready. Send a test ticket from your Help page to see how it arrives.</p>
            <button type="button" className="app-button" onClick={() => onSite(first.id)}>
              Get the code
            </button>
            {first.form_url && (
              <a
                className="app-button is-quiet"
                href={first.form_url}
                target="_blank"
                rel="noreferrer"
              >
                Preview form
              </a>
            )}
          </div>
        ) : filtered ? (
          <div className="work-none">
            <h2>No matching tickets</h2>
            <p>Try another name, subject, reference or website.</p>
          </div>
        ) : view === "resolved" ? (
          <div className="work-none">
            <h2>Nothing resolved yet</h2>
            <p>Tickets you finish are kept here.</p>
          </div>
        ) : (
          <div className="work-none">
            <h2>All caught up</h2>
            <p>New tickets from your website show up here.</p>
          </div>
        )
      ) : view === "resolved" ? (
        <div className="support-resolved">{rows(tickets)}</div>
      ) : (
        OPEN_STATUSES.map((status) => {
          const list = tickets.filter((ticket) => ticket.status === status);
          if (!list.length) return null;
          const shut = closed.includes(status);
          return (
            <section key={status} aria-label={TICKET_STATUS_LABELS[status]}>
              <button
                type="button"
                className="work-group"
                aria-expanded={!shut}
                onClick={() =>
                  setClosed((old) =>
                    shut ? old.filter((item) => item !== status) : [...old, status]
                  )
                }
              >
                <LineIcon name="chevron" size={15} weight={2.2} />
                {TICKET_STATUS_LABELS[status]}
                <span>{list.length}</span>
              </button>
              {!shut && rows(list)}
            </section>
          );
        })
      )}
      {more && (
        <div className="support-older">
          <button
            type="button"
            className="app-button is-quiet"
            disabled={loading}
            onClick={onOlder}
          >
            {loading ? "Loading…" : "Load older tickets"}
          </button>
          {filtered && <span>Searched the {loaded} loaded so far.</span>}
        </div>
      )}
    </>
  );
}

function TicketRow({
  ticket,
  assignee,
  open,
  now,
  onOpen,
}: {
  ticket: SupportTicket;
  assignee?: TeamMember;
  open: boolean;
  now: number;
  onOpen: () => void;
}) {
  const name = assignee && (assignee.display_name || assignee.username);
  return (
    <li
      className={cn("support-row", ticket.status === "resolved" && "is-resolved")}
      data-open={open || undefined}
      onClick={onOpen}
    >
      <span className="support-customer" aria-hidden="true">
        {supportInitial(ticket.customer_name)}
      </span>
      <span className="support-name">{ticket.customer_name}</span>
      <span className="support-subject">
        <button type="button" aria-current={open || undefined}>
          {ticket.subject}
        </button>
        <span aria-hidden="true">{ticket.details}</span>
      </span>
      <span className="support-assignee" title={name ?? "Nobody yet"}>
        {assignee && name ? (
          <Avatar name={name} />
        ) : (
          <span className="app-avatar is-empty">
            <LineIcon name="person" size={13} weight={2} />
          </span>
        )}
        <span className="sr-only">{name ? `Assigned to ${name}` : "Nobody assigned"}</span>
      </span>
      <PriorityBars priority={ticket.priority} />
      <span className="sr-only">{PRIORITY_LABELS[ticket.priority]} priority</span>
      <time dateTime={ticket.updated_at}>{timeAgo(ticket.updated_at, now)}</time>
    </li>
  );
}
