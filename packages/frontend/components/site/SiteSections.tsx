import type { ReactNode } from "react";
import { Knit } from "@/components/christmas/Knit";
import { Snow } from "@/components/christmas/Snow";
import { SiteIcon } from "./SiteIcons";
import { SiteMark } from "./SiteMark";

/** Indigo opening. `data-site-hero` tells the header when to turn white. */
export function SiteHero({
  title,
  lede,
  actions,
  note,
  festive,
  children,
}: {
  title: ReactNode;
  lede: string;
  actions?: ReactNode;
  note?: string;
  festive?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="site-hero">
      <div className="site-hero-bg" data-site-hero>
        <SiteMark />
        {festive && (
          <>
            <Knit band="foot" />
            <Snow />
          </>
        )}
      </div>
      <div className="site-wrap">
        <div className="site-hero-top site-on-indigo">
          <h1>{title}</h1>
          <div className="site-hero-side">
            <p>{lede}</p>
            {actions && <div className="site-cta">{actions}</div>}
            {note && <small>{note}</small>}
          </div>
        </div>
        {children}
      </div>
    </div>
  );
}

export function SiteIntro({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="site-intro">
      <h2>{title}</h2>
      <p className="site-lede">{children}</p>
    </div>
  );
}

export type SiteQuestion = { question: string; answer: string };

export function SiteFaq({
  title,
  questions,
  children,
}: {
  title: string;
  questions: readonly SiteQuestion[];
  children?: ReactNode;
}) {
  return (
    <section className="site-faq" id="faq">
      <div className="site-wrap">
        <div>
          <h2>{title}</h2>
          {children}
        </div>
        <div>
          {questions.map((item, index) => (
            <details key={item.question} open={index === 0}>
              <summary>
                {item.question}
                <SiteIcon name="plus" size={20} weight={2} />
              </summary>
              <p>{item.answer}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

export function SiteClose({
  title,
  actions,
  note,
  festive,
}: {
  title: ReactNode;
  actions: ReactNode;
  note: string;
  festive?: boolean;
}) {
  return (
    <div className="site-close site-on-indigo">
      <SiteMark />
      {festive && <Knit band="foot" />}
      <div className="site-wrap">
        <h2>{title}</h2>
        <div className="site-cta">{actions}</div>
        <p>{note}</p>
      </div>
    </div>
  );
}
