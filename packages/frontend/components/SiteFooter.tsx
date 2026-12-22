import Link from "next/link";
import { cookies } from "next/headers";
import { SiteMark } from "@/components/site/SiteMark";
import { LEGAL_DOCS, LEGAL_LINKS } from "@/lib/legal-links";
import { CONTACT, OPERATOR, siteHost } from "@/lib/legal.server";
import { DOCUMENTATION_LINKS } from "@/lib/documentation-links";
import { SITE_LINKS } from "@/lib/site-links";
import { AUTH_COOKIE } from "@/lib/cookies";
import "@/components/site/site.css";

/** Public pages retain every legal and configured operator contact link. */
export async function SiteFooter() {
  const hasSession = (await cookies()).has(AUTH_COOKIE);
  const groups = [
    {
      title: "Product",
      links: SITE_LINKS.map(({ href, label }) => ({
        href,
        label: href === "/product" ? "Overview" : label,
      })),
    },
    {
      title: "Guides",
      links: DOCUMENTATION_LINKS.map(({ href, label }) => ({
        href,
        label: href === "/docs" ? "All documentation" : label,
      })),
    },
    {
      title: "Account",
      links: hasSession
        ? [
            { href: "/tasks", label: "Open app" },
            { href: "/settings", label: "Settings" },
          ]
        : [
            { href: "/signup", label: "Create account" },
            { href: "/login", label: "Log in" },
          ],
    },
    { title: "Legal", links: LEGAL_LINKS.map((doc) => ({ href: doc.href, label: doc.nav })) },
  ];

  return (
    <footer className="site-foot site-night">
      <div className="site-foot-mark">
        <SiteMark />
      </div>
      <div className="site-wrap">
        <div className="site-g">
          <div className="site-foot-about">
            <Link href="/" className="site-brand" aria-label={`${OPERATOR.productName} home`}>
              <SiteMark />
              {OPERATOR.productName.toLowerCase()}
            </Link>
            <p>
              A clearer way for small teams to keep tasks, projects and progress in view.
              {OPERATOR.country ? ` Made in ${OPERATOR.country}.` : ""}
            </p>
            {CONTACT.email && (
              <a
                className="site-contact"
                href={`mailto:${CONTACT.email}?subject=${encodeURIComponent(OPERATOR.productName)}`}
              >
                {CONTACT.email}
              </a>
            )}
          </div>
          {groups.map((group) => (
            <nav key={group.title} aria-label={group.title}>
              <h2>{group.title}</h2>
              <ul>
                {group.links.map((link) => (
                  <li key={link.href}>
                    <Link href={link.href}>{link.label}</Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>
        <div className="site-b">
          <span>
            © 2026 {OPERATOR.name ?? OPERATOR.productName}
            {siteHost() ? ` · ${siteHost()}` : ""}
          </span>
          <span>
            No third-party trackers · <Link href={LEGAL_DOCS.cookies.href}>One session cookie</Link>
          </span>
        </div>
      </div>
    </footer>
  );
}
