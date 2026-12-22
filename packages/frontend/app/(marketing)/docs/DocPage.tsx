import { Children, isValidElement, type ReactNode } from "react";
import Link from "next/link";
import { SiteReading, type SiteAnchor } from "@/components/site/SiteReading";
import { DOCUMENTATION_LINKS } from "@/lib/documentation-links";

type Element = { id?: string; children?: ReactNode };

/** Reads each section's own `<h2 id>`, so the contents list cannot drift from the page. */
function anchors(children: ReactNode): SiteAnchor[] {
  return Children.toArray(children).flatMap((section) => {
    if (!isValidElement<Element>(section)) return [];
    const heading = Children.toArray(section.props.children).find(
      (child) => isValidElement<Element>(child) && child.type === "h2"
    );
    if (!isValidElement<Element>(heading) || !heading.props.id) return [];
    return [{ id: heading.props.id, title: Children.toArray(heading.props.children).join("") }];
  });
}

export function DocPage({
  current,
  title,
  description,
  children,
}: {
  current: (typeof DOCUMENTATION_LINKS)[number]["href"];
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <SiteReading
      title={title}
      lede={description}
      above={
        current === "/docs" ? undefined : (
          <nav className="site-crumbs" aria-label="Breadcrumb">
            <Link href="/docs">Documentation</Link>
            <span aria-hidden="true">/</span>
            <span aria-current="page">
              {DOCUMENTATION_LINKS.find((link) => link.href === current)?.label}
            </span>
          </nav>
        )
      }
      side={
        <nav aria-label="Documentation">
          <b>Guides</b>
          {DOCUMENTATION_LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              aria-current={link.href === current ? "page" : undefined}
            >
              {link.label}
            </Link>
          ))}
        </nav>
      }
      contents={anchors(children)}
    >
      {children}
    </SiteReading>
  );
}
