"use client";
import { count } from "@mokara/shared/format";
import { useState } from "react";
import { ErrorBanner } from "@/components/ErrorBanner";
import { LineIcon } from "@/components/LineIcon";
import { TicketBand, type TicketBrand } from "@/components/support/TicketCard";
import { useAsyncError } from "@/hooks/useAsyncError";

export type CreatedTicket = { id: string; reference: string; url: string; email: string };

export function TicketSent({
  brand,
  ticket,
  remaining,
  busy,
  error,
  onRetry,
  onAnother,
}: {
  brand: TicketBrand;
  ticket: CreatedTicket;
  /** Attachments that haven't arrived yet. */
  remaining: number;
  busy: boolean;
  error?: string;
  onRetry: () => void;
  onAnother: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const { run, error: copyError } = useAsyncError();
  const copy = async () => {
    const ok = await run(
      async () => {
        await navigator.clipboard.writeText(ticket.reference);
        return true;
      },
      { fallback: "Couldn’t copy it. Select the reference and copy it instead." }
    );
    if (ok) setCopied(true);
  };
  const files = count(remaining, "file");
  return (
    <div role="status">
      <TicketBand
        brand={brand}
        title="We’ve got your ticket"
        text="Thanks. Here’s what happens next."
        done
      />
      <div className="ct-body">
        <div className="ct-reference">
          <span>Reference</span>
          <b>{ticket.reference}</b>
          <button type="button" aria-label="Copy reference" onClick={() => void copy()}>
            {copied ? "Copied" : "Copy"}
          </button>
        </div>
        <ErrorBanner className="mt-3" message={copyError?.message} />
        {remaining > 0 && (
          <div className="ct-unsent">
            <p>{busy ? `Adding ${files}…` : `Your ticket is saved, but ${files} didn’t upload.`}</p>
            {!busy && (
              <button type="button" onClick={onRetry}>
                Retry attachments
              </button>
            )}
          </div>
        )}
        <ErrorBanner className="mt-3" message={error} />
        <ol className="ct-next">
          <li>
            <i>
              <LineIcon name="mail" size={18} />
            </i>
            <b>Check your email</b>
            <span>We’re sending a confirmation to {ticket.email}.</span>
          </li>
          <li>
            <i>
              <LineIcon name="eye" size={18} />
            </i>
            <b>We read your ticket</b>
            <span>You can follow it on your ticket page.</span>
          </li>
          <li>
            <i>
              <LineIcon name="chat" size={18} />
            </i>
            <b>We reply by email</b>
            <span>Answer from your ticket page whenever you’re ready.</span>
          </li>
        </ol>
        <div className="ct-end">
          <a className="ct-button" href={ticket.url} target="_blank" rel="noreferrer">
            View ticket
          </a>
          <button type="button" className="ct-button is-quiet" disabled={busy} onClick={onAnother}>
            Send another
          </button>
        </div>
      </div>
    </div>
  );
}
