"use client";
import { bytesText } from "@mokara/shared/format";
import { TEXT } from "@mokara/shared/limits";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { ErrorBanner } from "@/components/ErrorBanner";
import { LineIcon } from "@/components/LineIcon";
import { TicketBand, TicketCard } from "@/components/support/TicketCard";
import { useAsyncError } from "@/hooks/useAsyncError";
import { api } from "@/lib/api";
import { supportClock, supportConversation, supportDay, supportInitial } from "@/lib/support-model";
import type { SupportPublicDetail } from "@/lib/support-types";
import { ticketProgress } from "./ticket-progress";

const STAGES = ["Received", "In progress", "Resolved"];

export function CustomerTicketAccess({ id }: { id: string }) {
  const [token, setToken] = useState<string | null>(null);
  // URL fragments are browser-owned and never reach the server. Synchronize
  // the capability when a private link opens or its fragment changes.
  useEffect(() => {
    const read = () => setToken(window.location.hash.slice(1));
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, []);
  if (token === null) return <Opening />;
  if (!/^[A-Za-z0-9_-]{43}$/.test(token)) return <BrokenLink />;
  return <CustomerTicket key={`${id}:${token}`} id={id} token={token} />;
}

const Opening = () => (
  <p className="ct-opening" role="status">
    Opening your ticket…
  </p>
);

function BrokenLink() {
  return (
    <TicketCard>
      <div className="ct-body is-notice">
        <span className="ct-check">
          <LineIcon name="lock" size={26} />
        </span>
        <h1>This link doesn’t open a ticket</h1>
        <p className="ct-muted">
          It may have expired, or part of it is missing. Open the full link from your latest email,
          or copy and paste all of it.
        </p>
      </div>
    </TicketCard>
  );
}

function CustomerTicket({ id, token }: { id: string; token: string }) {
  const [data, setData] = useState<SupportPublicDetail | null>(null);
  const [revision, setRevision] = useState(0);
  const [refused, setRefused] = useState(false);
  const { run, error, clearError } = useAsyncError();
  const [body, setBody] = useState(""),
    [busy, setBusy] = useState(false);
  const pending = useRef(false),
    request = useRef<string | null>(null);
  // Synchronize with the ticket on the server, on opening and after a reply.
  useEffect(() => {
    const controller = new AbortController();
    void run(
      () =>
        supportConversation((cursor) =>
          api.publicSupportTicket(id, token, cursor, controller.signal)
        ),
      {
        signal: controller.signal,
        onError: (failure) => setRefused(failure.code === "support_access"),
      }
    ).then((result) => {
      if (result) setData(result);
    });
    return () => controller.abort();
  }, [id, token, revision, run]);

  async function reply(event: FormEvent) {
    event.preventDefault();
    if (pending.current || !body.trim()) return;
    pending.current = true;
    setBusy(true);
    clearError();
    request.current ??= crypto.randomUUID();
    const requestId = request.current;
    try {
      const sent = await run(() =>
        api.publicSupportReply(id, token, { request_id: requestId, body: body.trim() })
      );
      if (!sent) return;
      setBody("");
      request.current = null;
      setRevision((n) => n + 1);
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }
  async function download(file: SupportPublicDetail["attachments"][number]) {
    clearError();
    const blob = await run(() => api.downloadSupportFile(id, token, file.id));
    if (!blob) return;
    const url = URL.createObjectURL(blob),
      anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = file.name;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  if (refused) return <BrokenLink />;
  if (!data)
    return error ? (
      <TicketCard>
        <div className="ct-body is-notice">
          <h1>Your ticket didn’t load</h1>
          <p className="ct-muted">{error.message}</p>
          <div className="ct-end">
            <button
              type="button"
              className="ct-button"
              onClick={() => {
                clearError();
                setRevision((n) => n + 1);
              }}
            >
              Try again
            </button>
          </div>
        </div>
      </TicketCard>
    ) : (
      <Opening />
    );

  const { ticket } = data;
  const brand = {
    name: data.site_name,
    accent: data.site_accent,
    button_text_color: data.site_button_text_color,
  };
  const progress = ticketProgress(data);
  const resolved = ticket.status === "resolved";
  const talk = [
    {
      id: ticket.id,
      author: "",
      from_customer: true,
      body: ticket.details,
      created_at: ticket.created_at,
    },
    ...data.messages,
  ];
  return (
    <TicketCard brand={brand} wide>
      <TicketBand brand={brand} title={ticket.subject} reference={ticket.reference} />
      <div className="ct-ticket">
        <div className="ct-main">
          <ol className="ct-progress" aria-label="Progress">
            {STAGES.map((name, index) => {
              const passed = index < progress.stage;
              return (
                <li
                  key={name}
                  data-state={passed ? "done" : index === progress.stage ? "now" : undefined}
                  aria-current={index === Math.min(progress.stage, 2) ? "step" : undefined}
                >
                  <i>{passed && <LineIcon name="tick" weight={2.8} />}</i>
                  {name}
                </li>
              );
            })}
          </ol>
          <div className="ct-turn" role="status">
            <LineIcon name={progress.icon} size={22} />
            <div>
              <b>{progress.title}</b>
              <span>{progress.text}</span>
            </div>
          </div>
          {talk.map((message, index) => {
            const day = supportDay(message.created_at);
            const before = talk[index - 1];
            const mine = message.from_customer;
            return (
              <div key={message.id}>
                {(!before || supportDay(before.created_at) !== day) && (
                  <p className="ct-day">{day}</p>
                )}
                <article className="ct-bubble" data-mine={mine || undefined}>
                  <header>
                    {mine ? "You" : message.author}
                    <time dateTime={message.created_at}>{supportClock(message.created_at)}</time>
                  </header>
                  {!mine && <i aria-hidden="true">{supportInitial(message.author)}</i>}
                  <div>{message.body}</div>
                </article>
              </div>
            );
          })}
          {data.next_cursor && (
            <button
              type="button"
              className="ct-button is-quiet ct-later"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                const more = await run(() =>
                  supportConversation(
                    (cursor) => api.publicSupportTicket(id, token, cursor),
                    data.next_cursor ?? undefined
                  )
                );
                setBusy(false);
                if (more)
                  setData({
                    ...data,
                    messages: [...data.messages, ...more.messages],
                    next_cursor: more.next_cursor,
                  });
              }}
            >
              Show later messages
            </button>
          )}
          <form className="ct-reply" onSubmit={(event) => void reply(event)}>
            <label htmlFor="ticket-reply">{resolved ? "Open it again" : "Your reply"}</label>
            <textarea
              id="ticket-reply"
              value={body}
              maxLength={TEXT.ticketDetails}
              disabled={busy}
              placeholder={
                resolved ? "Tell us what’s still wrong" : "Add details, or tell us it’s solved"
              }
              onChange={(event) => {
                setBody(event.target.value);
                request.current = null;
              }}
            />
            <ErrorBanner className="mt-3" message={error?.message} />
            <div className="ct-end">
              <span>{data.site_name} gets this right away.</span>
              <button className="ct-button" disabled={busy || !body.trim()}>
                {busy ? "Sending…" : "Send reply"}
              </button>
            </div>
          </form>
        </div>
        <aside className="ct-side">
          <h2>Your ticket</h2>
          <dl>
            <dt>Reference</dt>
            <dd className="is-code">{ticket.reference}</dd>
            <dt>Sent</dt>
            <dd>
              {supportDay(ticket.created_at)}, {supportClock(ticket.created_at)}
            </dd>
          </dl>
          {data.attachments.length > 0 && (
            <>
              <h2>Files</h2>
              {data.attachments.map((file) => (
                <button
                  type="button"
                  className="ct-file"
                  key={file.id}
                  aria-label={`Download ${file.name}`}
                  onClick={() => void download(file)}
                >
                  <i>
                    <LineIcon name="file" size={20} />
                  </i>
                  <span>
                    {file.name}
                    <small>{bytesText(file.size_bytes)}</small>
                  </span>
                  <LineIcon name="download" size={17} />
                </button>
              ))}
            </>
          )}
          <h2>Keep this link private</h2>
          <p>Anyone who has it can read this ticket and reply as you.</p>
        </aside>
      </div>
    </TicketCard>
  );
}
