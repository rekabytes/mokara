import type { ReactNode } from "react";
import { SiteMark } from "./SiteMark";

export type SiteAnchor = { id: string; title: string };

/** Long-form page: indigo title band, side navigation and one reading column.
 *  Shared by the documentation and legal routes, whose layouts load reading.css. */
export function SiteReading({
  title,
  lede,
  above,
  below,
  side,
  contents,
  numbered = false,
  children,
}: {
  title: string;
  lede: string;
  /** Sits over the title, such as a breadcrumb. */
  above?: ReactNode;
  /** Sits under the lede, such as document dates. */
  below?: ReactNode;
  /** Links to sibling pages, over the contents list. */
  side?: ReactNode;
  contents: readonly SiteAnchor[];
  /** Number the contents list, for documents that cite their own sections. */
  numbered?: boolean;
  children: ReactNode;
}) {
  const List = numbered ? "ol" : "ul";
  const list = (
    <List>
      {contents.map(({ id, title: label }) => (
        <li key={id}>
          <a href={`#${id}`}>{label}</a>
        </li>
      ))}
    </List>
  );
  return (
    <main id="main" className="site site-reading">
      <div className="site-reading-hero" data-site-hero>
        <SiteMark />
        <div className="site-wrap site-on-indigo">
          {above}
          <h1>{title}</h1>
          <p>{lede}</p>
          {below}
        </div>
      </div>
      <div className="site-wrap site-reading-body">
        <div className="site-side">
          {side}
          <nav aria-label="On this page" className="site-contents">
            <b>On this page</b>
            {list}
          </nav>
          <details className="site-contents-small">
            <summary>On this page</summary>
            {list}
          </details>
        </div>
        <article className="site-prose">{children}</article>
      </div>
    </main>
  );
}
