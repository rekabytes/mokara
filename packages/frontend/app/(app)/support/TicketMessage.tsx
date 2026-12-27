import { clockText, recentDay } from "@mokara/shared/format";
import type { ReactNode } from "react";
import { Avatar } from "@/components/Avatar";
import { supportInitial } from "@/lib/support-model";

export function TicketMessage({
  author,
  kind,
  at,
  body,
  children,
}: {
  author: string;
  kind: "customer" | "team" | "note";
  at: string;
  body: string;
  children?: ReactNode;
}) {
  return (
    <article className="support-message" data-kind={kind}>
      {kind === "customer" ? (
        <span className="support-customer" aria-hidden="true">
          {supportInitial(author)}
        </span>
      ) : (
        <Avatar name={author} />
      )}
      <header>
        {author}
        {kind === "note" && <em>Note</em>}
        <time dateTime={at}>
          {recentDay(at)}, {clockText(at)}
        </time>
      </header>
      <p>{body}</p>
      {children}
    </article>
  );
}
