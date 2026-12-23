import type { ReactNode } from "react";
import { LineIcon } from "@/components/LineIcon";
import { SiteMark } from "@/components/site/SiteMark";
import { cn } from "@/lib/cn";
import { supportInitial, supportTheme } from "@/lib/support-model";
import { TICKET_TOPICS, type TicketTopic } from "./ticket-topics";
// The pieces of the pages a business's customers see, in the business's color.
// The website editor draws the same first step as its preview.

export type TicketBrand = { name: string; accent: string; button_text_color?: string | null };

export function TicketCard({
  brand,
  wide = false,
  children,
}: {
  brand?: TicketBrand;
  wide?: boolean;
  children: ReactNode;
}) {
  return (
    <section
      className={cn("ct-card", wide && "is-wide")}
      style={supportTheme(brand?.accent ?? "#475569", brand?.button_text_color)}
    >
      {children}
      <p className="ct-powered">
        Powered by <SiteMark />
        Mokara
      </p>
    </section>
  );
}

export function TicketBand({
  brand,
  title,
  text,
  reference,
  done = false,
}: {
  brand: TicketBrand;
  title: string;
  text?: string;
  reference?: string;
  done?: boolean;
}) {
  const name = brand.name.trim() || "Your business";
  return (
    <header className="ct-band">
      <div className="ct-who">
        <i aria-hidden="true">{supportInitial(name)}</i>
        <span>{name}</span>
        {reference && <code>{reference}</code>}
      </div>
      {done && (
        <span className="ct-check">
          <LineIcon name="tick" size={28} weight={2.4} />
        </span>
      )}
      <h1>{title}</h1>
      {text && <p>{text}</p>}
    </header>
  );
}

export function TicketSteps({ step, onBack }: { step: 1 | 2 | 3; onBack?: () => void }) {
  return (
    <div className="ct-steps">
      {onBack && (
        <button type="button" aria-label="Back" onClick={onBack}>
          <LineIcon name="back" size={18} weight={2.2} />
        </button>
      )}
      <span>Step {step} of 3</span>
      {[1, 2, 3].map((n) => (
        <i key={n} data-on={n <= step || undefined} aria-hidden="true" />
      ))}
    </div>
  );
}

/** The first step: pick what it is about. */
export function TicketStart({
  brand,
  greeting,
  available,
  selected,
  onPick,
}: {
  brand: TicketBrand;
  greeting: string;
  available: boolean;
  selected?: TicketTopic["type"];
  onPick?: (topic: TicketTopic) => void;
}) {
  return (
    <>
      <TicketBand brand={brand} title="How can we help?" text={greeting.trim()} />
      <div className="ct-body">
        {available ? (
          <>
            <TicketSteps step={1} />
            <h2>What is it about?</h2>
            <div className="ct-topics">
              {TICKET_TOPICS.map((topic) => (
                <button
                  key={topic.type}
                  type="button"
                  aria-pressed={selected === topic.type}
                  onClick={() => onPick?.(topic)}
                >
                  <i>
                    <LineIcon name={topic.icon} size={22} weight={1.7} />
                  </i>
                  <b>{topic.name}</b>
                  <span>{topic.hint}</span>
                </button>
              ))}
            </div>
          </>
        ) : (
          <>
            <h2>We can’t take new tickets right now</h2>
            <p className="ct-muted">
              Please contact {brand.name.trim() || "us"} directly. If you already have a ticket, the
              link in your email still works.
            </p>
          </>
        )}
      </div>
    </>
  );
}
