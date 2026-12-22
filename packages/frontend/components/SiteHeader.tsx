import Link from "next/link";
import { SiteHeaderFrame } from "@/components/site/SiteHeaderFrame";
import { SiteMark } from "@/components/site/SiteMark";
import { SiteMobileMenu, SiteNavLinks } from "@/components/site/SiteNavLinks";
import { OPERATOR } from "@/lib/legal.server";
import "@/components/site/site.css";

/** Public navigation; the caller resolves the session, not the browser. */
export function SiteHeader({ hasSession }: { hasSession: boolean }) {
  const authHref = hasSession ? "/tasks" : "/login";
  const authLabel = hasSession ? "Open app" : "Log in";

  return (
    <SiteHeaderFrame>
      <div className="site-wrap">
        <Link href="/" className="site-brand" aria-label={`${OPERATOR.productName} home`}>
          <SiteMark />
          {OPERATOR.productName.toLowerCase()}
        </Link>
        <nav aria-label="Main navigation">
          <SiteNavLinks />
        </nav>
        {!hasSession && (
          <Link className="site-login" href="/login">
            Log in
          </Link>
        )}
        <Link className="site-btn site-btn-white" href={hasSession ? "/tasks" : "/signup"}>
          {hasSession ? "Open workspace" : "Start free"}
        </Link>
        <SiteMobileMenu authHref={authHref} authLabel={authLabel} />
      </div>
    </SiteHeaderFrame>
  );
}
