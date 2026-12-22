import Link from "next/link";
import type { ReactNode } from "react";
import { SiteReading } from "@/components/site/SiteReading";
import { LEGAL_LINKS, type LegalDocMeta } from "@/lib/legal-links";
import {
  ADDRESS_NOT_PUBLISHED,
  CONTACT,
  GOVERNING_LAW,
  LEGAL_EFFECTIVE,
  LEGAL_UPDATED,
  OPERATOR,
  siteOrigin,
} from "@/lib/legal.server";

/**
 * Chrome + content primitives for the public legal documents.
 *
 * A page supplies a flat, ordered array of sections; the "On this page" index
 * is generated from that same array, so the navigation can never drift away
 * from the body. Everything typographic here is deliberately quiet — these
 * pages are read, not admired.
 */

export type LegalSection = {
  /** Anchor id, also used by the index. */
  id: string;
  title: string;
  body: ReactNode;
};

export function LegalDoc({ meta, sections }: { meta: LegalDocMeta; sections: LegalSection[] }) {
  return (
    <SiteReading
      title={meta.title}
      lede={meta.lede}
      below={
        <dl className="site-facts">
          {[
            ["Last updated", LEGAL_UPDATED],
            ["Effective", LEGAL_EFFECTIVE],
            ["Governing law", GOVERNING_LAW],
          ].map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      }
      side={
        <nav aria-label="Legal documents">
          <b>Legal</b>
          {LEGAL_LINKS.map((link) => (
            <Link
              key={link.slug}
              href={link.href}
              aria-current={link.slug === meta.slug ? "page" : undefined}
            >
              {link.nav}
            </Link>
          ))}
        </nav>
      }
      contents={sections}
      numbered
    >
      {sections.map((section, index) => (
        <section key={section.id} id={section.id}>
          <h2>
            {index + 1}. {section.title}
          </h2>
          {section.body}
        </section>
      ))}
    </SiteReading>
  );
}

/* ---------------------------------------------------------------- primitives */

export function P({ children }: { children: ReactNode }) {
  return <p>{children}</p>;
}

export function L({ items, ordered = false }: { items: ReactNode[]; ordered?: boolean }) {
  const Tag = ordered ? "ol" : "ul";
  return (
    <Tag>
      {items.map((item, i) => (
        <li key={i}>{item}</li>
      ))}
    </Tag>
  );
}

export function Sub({ n, children }: { n?: string; children: ReactNode }) {
  return (
    <h3>
      {n && `${n} `}
      {children}
    </h3>
  );
}

export function Strong({ children }: { children: ReactNode }) {
  return <strong>{children}</strong>;
}

export function Code({ children }: { children: ReactNode }) {
  return <code>{children}</code>;
}

export function Internal({ href, children }: { href: string; children: ReactNode }) {
  return <Link href={href}>{children}</Link>;
}

export function LegalTable({ head, rows }: { head: ReactNode[]; rows: ReactNode[][] }) {
  return (
    <div className="site-table">
      <table className="min-w-[520px]">
        <thead>
          <tr>
            {head.map((h, i) => (
              <th key={i} scope="col">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, r) => (
            <tr key={r}>
              {row.map((cell, c) => (
                <td key={c}>{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Callout({
  tone = "info",
  title,
  children,
}: {
  tone?: "info" | "warn";
  title?: string;
  children: ReactNode;
}) {
  return (
    <div className={`site-callout${tone === "warn" ? " site-callout-warn" : ""}`}>
      {title && (
        <p>
          <strong>{title}</strong>
        </p>
      )}
      {children}
    </div>
  );
}

/** A value the deployment has not provided. Highlighted on purpose. */
export function Pending({ varName, children }: { varName?: string; children: ReactNode }) {
  return (
    <span
      title={
        varName
          ? `Not configured — set ${varName} in the frontend environment (see .env.example)`
          : "Not configured — set the matching value in the frontend environment"
      }
      className="rounded-[6px] border border-dashed border-[var(--color-warning)] bg-[var(--color-warning-soft)] px-[0.45em] py-[0.12em] font-label text-[0.82em] text-[var(--color-warning)]"
    >
      {children}
    </span>
  );
}

/**
 * Render an operator-supplied value inline, or the chip naming the variable.
 * Exported so the documents can use it inside prose.
 */
export const field = (value: string | null, varName: string, label?: string): ReactNode =>
  value ?? <Pending varName={varName}>{label ?? varName}</Pending>;

/** The operator's inbox as a mailto, straight from the environment. */
export function Mailto({ label }: { label?: string }) {
  if (!CONTACT.email) return <Pending varName="LEG_CONTACT_EMAIL">contact email</Pending>;
  return (
    <a href={`mailto:${CONTACT.email}?subject=${encodeURIComponent(OPERATOR.productName)}`}>
      {label ?? CONTACT.email}
    </a>
  );
}

/**
 * Operator identity block — the part a PDPA/GDPR notice has to state. Rows come
 * from lib/legal.ts; a row that is deliberately not published (the address)
 * renders as plain text, while an unknown value still renders as a chip.
 */
export function ContactBlock() {
  const origin = siteOrigin();
  const rows: [string, ReactNode][] = [
    [
      "Service",
      origin ? (
        <a href={origin}>{origin.replace(/^https?:\/\//, "")}</a>
      ) : (
        <Pending varName="NEXT_PUBLIC_SITE_URL">NEXT_PUBLIC_SITE_URL</Pending>
      ),
    ],
    [
      "Data controller",
      OPERATOR.name ?? <Pending varName="LEG_OPERATOR_NAME">operator name</Pending>,
    ],
    [
      "Registration",
      OPERATOR.registrationNo ?? (
        <Pending varName="LEG_OPERATOR_REGISTRATION">registration no.</Pending>
      ),
    ],
    ["Requests inbox", <Mailto key="inbox" />],
    ["Correspondence address", CONTACT.postalAddress ?? ADDRESS_NOT_PUBLISHED],
    [
      "Data protection officer",
      CONTACT.email === null ? (
        <Pending key="dpo" varName="LEG_CONTACT_EMAIL">
          DPO contact
        </Pending>
      ) : (
        <span key="dpo">
          No separate officer — requests reach the operator via <Mailto />
        </span>
      ),
    ],
  ];
  if (OPERATOR.entityNote) rows.splice(3, 0, ["Legal status", OPERATOR.entityNote]);
  return (
    <div className="site-table">
      <table>
        <tbody>
          {rows.map(([label, value]) => (
            <tr key={label}>
              <th scope="row">{label}</th>
              <td>{value}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
