"use client";
import { TEXT } from "@mokara/shared/limits";
import { useRef, useState } from "react";
import { ErrorBanner } from "@/components/ErrorBanner";

export function TicketComposer({
  customer,
  email,
  busy,
  error,
  onEdit,
  onSend,
}: {
  customer: string;
  email: string;
  busy: boolean;
  error?: string;
  onEdit: () => void;
  onSend: (body: string, internal: boolean, requestId: string) => Promise<boolean>;
}) {
  const [body, setBody] = useState(""),
    [note, setNote] = useState(false);
  const text = useRef<HTMLTextAreaElement>(null);
  // Sending the same words again after a lost answer must not send them twice.
  const requestId = useRef<string | null>(null);
  const pick = (next: boolean) => {
    requestId.current = null;
    setNote(next);
    text.current?.focus();
  };
  return (
    <form
      className="support-composer"
      data-note={note || undefined}
      onSubmit={async (event) => {
        event.preventDefault();
        if (busy || !body.trim()) return;
        requestId.current ??= crypto.randomUUID();
        if (!(await onSend(body.trim(), note, requestId.current))) return;
        requestId.current = null;
        setBody("");
      }}
    >
      <div className="support-modes" role="group" aria-label="Write a">
        <button type="button" aria-pressed={!note} onClick={() => pick(false)}>
          Reply
        </button>
        <button type="button" aria-pressed={note} onClick={() => pick(true)}>
          Note to team
        </button>
      </div>
      <ErrorBanner className="mt-2" message={error} />
      <div className="support-write">
        <textarea
          ref={text}
          aria-label={note ? "Note" : "Reply"}
          placeholder={
            note ? "Only your workspace sees this" : `Write to ${customer.split(" ")[0]}`
          }
          value={body}
          maxLength={TEXT.ticketDetails}
          readOnly={busy}
          onChange={(event) => {
            requestId.current = null;
            setBody(event.target.value);
            onEdit();
          }}
          onKeyDown={(event) => {
            if (event.key !== "Enter" || !(event.metaKey || event.ctrlKey)) return;
            event.preventDefault();
            event.currentTarget.form?.requestSubmit();
          }}
        />
        <div>
          <span>{note ? "Never sent to the customer" : `Emailed to ${email}`}</span>
          <button className="app-button" disabled={busy || !body.trim()}>
            {busy ? "Saving…" : note ? "Save note" : "Send reply"}
          </button>
        </div>
      </div>
    </form>
  );
}
