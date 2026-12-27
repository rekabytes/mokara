"use client";
import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { Avatar } from "@/components/Avatar";
import { LineIcon } from "@/components/LineIcon";
import { PriorityBars } from "@/components/PriorityBars";
import { MenuAction, MenuItem, PropertyMenu } from "@/components/PropertyMenu";
import { StatusMark } from "@/components/StatusMark";
import { useAsyncError } from "@/hooks/useAsyncError";
import { useDialogFocus } from "@/hooks/use-dialog-focus";
import { api, type TeamMember } from "@/lib/api";
import { supportConversation, supportInitial } from "@/lib/support-model";
import type { SupportDetail, SupportTicket } from "@/lib/support-types";
import {
  PRIORITIES,
  PRIORITY_LABELS,
  TICKET_STATUS_LABELS,
  TICKET_STATUSES,
} from "@mokara/shared/options";
import { TicketComposer } from "./TicketComposer";
import { TicketMessage } from "./TicketMessage";
import { TicketTask } from "./TicketTask";
import { STATUS_MARK } from "./ticket-model";
import { usePanelEscape } from "@/hooks/use-panel-escape";

type Change = Partial<Pick<SupportTicket, "status" | "priority" | "assignee_id">>;
const PICTURE = /\.(png|jpe?g|gif|webp)$/i;

export function TicketPanel({
  teamId,
  ticket,
  siteName,
  members,
  onUpdate,
  onRefresh,
  onClose,
}: {
  teamId: string;
  ticket: SupportTicket;
  siteName: string;
  members: TeamMember[];
  /** Changes the row in the list at once. */
  onUpdate: (change: Partial<SupportTicket>) => void;
  /** Reads the list again. */
  onRefresh: () => void;
  onClose: () => void;
}) {
  const [detail, setDetail] = useState<SupportDetail | null>(null);
  const [revision, setRevision] = useState(0);
  const [busy, setBusy] = useState(false);
  const pending = useRef(false),
    end = useRef<HTMLDivElement>(null);
  const { run, error, clearError } = useAsyncError();
  const focus = useDialogFocus({ mediaQuery: "(max-width: 800px)" });
  usePanelEscape(onClose);

  // Synchronize the conversation with the server: on opening, after our own
  // message, and when the list says the ticket changed.
  useEffect(() => {
    const controller = new AbortController(),
      { signal } = controller;
    void run(
      () => supportConversation((cursor) => api.supportTicket(teamId, ticket.id, cursor, signal)),
      { signal, loginFrom: "/support" }
    ).then((result) => {
      if (result) setDetail(result);
    });
    return () => controller.abort();
  }, [teamId, ticket.id, ticket.updated_at, revision, run]);

  /** One change at a time; the server's answer decides what stays on screen. */
  async function act<T>(work: () => Promise<T>) {
    if (pending.current) return null;
    pending.current = true;
    setBusy(true);
    clearError();
    try {
      return await run(work, { loginFrom: "/support" });
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }
  async function patch(change: Change) {
    if (!(await act(() => api.patchSupportTicket(teamId, ticket.id, change)))) return;
    onUpdate(change);
    onRefresh();
  }
  async function send(body: string, internal: boolean, requestId: string) {
    const sent = await act(() =>
      api.replySupportTicket(teamId, ticket.id, { request_id: requestId, body, internal })
    );
    if (!sent) return false;
    if (!internal) onUpdate({ status: "waiting" });
    setDetail(
      (old) =>
        old && {
          ...old,
          messages: [
            ...old.messages,
            {
              id: requestId,
              author: "You",
              from_customer: false,
              internal,
              body,
              created_at: new Date().toISOString(),
            },
          ],
        }
    );
    // After React has drawn it; scrolling is the browser's.
    requestAnimationFrame(() => end.current?.scrollIntoView({ block: "end" }));
    setRevision((n) => n + 1);
    onRefresh();
    return true;
  }
  async function later() {
    const from = detail?.next_cursor;
    if (!from) return;
    const more = await act(() =>
      supportConversation((cursor) => api.supportTicket(teamId, ticket.id, cursor), from)
    );
    if (more)
      setDetail(
        (old) =>
          old && {
            ...old,
            messages: [...old.messages, ...more.messages],
            next_cursor: more.next_cursor,
          }
      );
  }
  const copy = () =>
    run(() => navigator.clipboard.writeText(ticket.reference), {
      fallback: "Couldn’t copy the reference. Select it and copy it instead.",
    });

  const nameOf = (member: TeamMember) => member.display_name || member.username;
  const assignee = members.find((member) => member.user_id === ticket.assignee_id);
  const resolved = ticket.status === "resolved";
  return (
    <aside
      ref={focus}
      data-focus-scope
      data-side-panel
      tabIndex={-1}
      aria-label="Ticket details"
      className="work-detail"
    >
      <div className="work-detail-top">
        <span className="work-detail-id">{ticket.reference}</span>
        <PropertyMenu
          look="icon"
          label="Ticket actions"
          value={<LineIcon name="dots" size={20} weight={3} />}
        >
          <MenuAction onClick={() => void copy()}>
            <LineIcon name="link" />
            Copy reference
          </MenuAction>
          <MenuAction onClick={() => void patch({ status: resolved ? "open" : "resolved" })}>
            <LineIcon name={resolved ? "restore" : "tick"} />
            {resolved ? "Open again" : "Mark as resolved"}
          </MenuAction>
        </PropertyMenu>
        <button
          type="button"
          aria-label="Close ticket"
          onClick={onClose}
          className="app-icon-button"
        >
          <LineIcon name="close" size={18} weight={2} />
        </button>
      </div>

      <div className="work-detail-body support-detail">
        <h2>{ticket.subject}</h2>
        <div className="support-from">
          <span className="support-customer" aria-hidden="true">
            {supportInitial(ticket.customer_name)}
          </span>
          <div>
            <b>{ticket.customer_name}</b>
            <a href={`mailto:${ticket.customer_email}`}>{ticket.customer_email}</a>
          </div>
        </div>
        <dl className="app-props">
          <dt>Status</dt>
          <dd>
            <PropertyMenu
              look="row"
              label="Status"
              value={
                <>
                  <StatusMark status={STATUS_MARK[ticket.status]} />
                  <span>{TICKET_STATUS_LABELS[ticket.status]}</span>
                </>
              }
            >
              {TICKET_STATUSES.map((status) => (
                <MenuItem
                  key={status}
                  selected={status === ticket.status}
                  icon={<StatusMark status={STATUS_MARK[status]} />}
                  onClick={() => void patch({ status })}
                >
                  {TICKET_STATUS_LABELS[status]}
                </MenuItem>
              ))}
            </PropertyMenu>
          </dd>
          <dt>Priority</dt>
          <dd>
            <PropertyMenu
              look="row"
              label="Priority"
              size="narrow"
              value={
                <>
                  <PriorityBars priority={ticket.priority} />
                  <span>{PRIORITY_LABELS[ticket.priority]}</span>
                </>
              }
            >
              {PRIORITIES.toReversed().map((priority) => (
                <MenuItem
                  key={priority}
                  selected={priority === ticket.priority}
                  icon={<PriorityBars priority={priority} />}
                  onClick={() => void patch({ priority })}
                >
                  {PRIORITY_LABELS[priority]}
                </MenuItem>
              ))}
            </PropertyMenu>
          </dd>
          <dt>Assignee</dt>
          <dd>
            <PropertyMenu
              look="row"
              label="Assignee"
              empty={!assignee}
              value={
                assignee ? (
                  <>
                    <Avatar name={nameOf(assignee)} />
                    <span>{nameOf(assignee)}</span>
                  </>
                ) : (
                  <>
                    <LineIcon name="person" />
                    <span>Nobody yet</span>
                  </>
                )
              }
            >
              <MenuItem
                selected={!ticket.assignee_id}
                icon={
                  <span className="app-avatar is-empty">
                    <LineIcon name="person" size={13} weight={2} />
                  </span>
                }
                onClick={() => void patch({ assignee_id: null })}
              >
                Nobody
              </MenuItem>
              {members.map((member) => (
                <MenuItem
                  key={member.user_id}
                  selected={member.user_id === ticket.assignee_id}
                  icon={<Avatar name={nameOf(member)} />}
                  onClick={() => void patch({ assignee_id: member.user_id })}
                >
                  {nameOf(member)}
                </MenuItem>
              ))}
            </PropertyMenu>
          </dd>
          <dt>About</dt>
          <dd className="support-prop">
            {ticket.request_type}, {ticket.area}
          </dd>
          <dt>Website</dt>
          <dd className="support-prop">{siteName}</dd>
          <dt>Task</dt>
          <dd>
            <TicketTask
              taskId={ticket.task_id}
              busy={busy}
              run={run}
              act={act}
              onCreate={async () => {
                const created = await act(() => api.supportTicketTask(teamId, ticket.id));
                if (!created) return;
                onUpdate({ task_id: created.task_id });
                onRefresh();
              }}
            />
          </dd>
        </dl>
        {detail?.email_status === "failed" && (
          <p className="support-unsent">
            The last email to this customer didn’t go out. They can still read it on their ticket
            page.
          </p>
        )}
        <section className="support-talk" aria-label="Conversation">
          <h3>Conversation</h3>
          <TicketMessage
            author={ticket.customer_name}
            kind="customer"
            at={ticket.created_at}
            body={ticket.details}
          >
            {detail && detail.attachments.length > 0 && (
              <div className="support-files">
                {detail.attachments.map((file) => (
                  <a key={file.id} href={api.workspaceFileUrl(teamId, file.id, "download")}>
                    {PICTURE.test(file.name) ? (
                      <Image
                        unoptimized
                        width={76}
                        height={60}
                        src={api.workspaceFileUrl(teamId, file.id, "preview")}
                        alt=""
                      />
                    ) : (
                      <LineIcon name="file" size={18} />
                    )}
                    <span>{file.name}</span>
                  </a>
                ))}
              </div>
            )}
          </TicketMessage>
          {detail
            ? detail.messages.map((message) => (
                <TicketMessage
                  key={message.id}
                  author={message.author}
                  kind={message.from_customer ? "customer" : message.internal ? "note" : "team"}
                  at={message.created_at}
                  body={message.body}
                />
              ))
            : !error && (
                <p className="support-prop work-wait" role="status">
                  Loading the conversation…
                </p>
              )}
          {detail?.next_cursor && (
            <button
              type="button"
              className="app-button is-quiet support-later"
              disabled={busy}
              onClick={() => void later()}
            >
              Show later messages
            </button>
          )}
          {resolved && (
            <p className="support-closed">
              <StatusMark status="done" />
              Resolved. Replying opens it again.
            </p>
          )}
          <div ref={end} />
        </section>
      </div>
      <TicketComposer
        customer={ticket.customer_name}
        email={ticket.customer_email}
        busy={busy}
        error={error?.message}
        onEdit={clearError}
        onSend={send}
      />
    </aside>
  );
}
