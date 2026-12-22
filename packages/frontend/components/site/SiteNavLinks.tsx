"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { SITE_LINKS } from "@/lib/site-links";
import { SiteIcon } from "./SiteIcons";

export function SiteNavLinks() {
  const pathname = usePathname();
  return SITE_LINKS.map((link) => (
    <Link
      key={link.href}
      href={link.href}
      aria-current={pathname === link.href ? "page" : undefined}
    >
      {link.label}
    </Link>
  ));
}

/** Keyed by path so a finished navigation leaves the menu closed. */
export function SiteMobileMenu({ authHref, authLabel }: { authHref: string; authLabel: string }) {
  return (
    <details className="site-menu" key={usePathname()}>
      <summary aria-label="Toggle navigation">
        <SiteIcon name="menu" size={24} />
      </summary>
      <div
        onClick={(event) => {
          // Same-page anchors keep the path, so close the menu here as well.
          if (event.target instanceof HTMLAnchorElement)
            event.currentTarget.closest("details")?.removeAttribute("open");
        }}
      >
        <SiteNavLinks />
        <Link href={authHref}>{authLabel}</Link>
      </div>
    </details>
  );
}
