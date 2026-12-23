import type { Metadata } from "next";
import { PRIVATE_ROBOTS } from "@/lib/seo.server";
import { SiteMark } from "@/components/site/SiteMark";
import { SiteAccessForm } from "./SiteAccessForm";
import "@/components/site/site.css";
import "@/components/site/auth.css";

export const metadata: Metadata = { title: "Private site", robots: PRIVATE_ROBOTS };

/** proxy.ts shows this in place of any page until the visitor enters the site password. */
export default function SiteAccessPage() {
  return (
    <div className="public-site auth">
      <div className="auth-bg">
        <SiteMark />
      </div>
      <header className="auth-head site-wrap">
        <span className="site-brand">
          <SiteMark />
          mokara
        </span>
      </header>
      <main className="auth-gate site-wrap">
        <section className="auth-card" aria-labelledby="access-heading">
          <h1 id="access-heading">This site is private</h1>
          <p className="auth-lede">Enter the site password to continue.</p>
          <div className="auth-body">
            <SiteAccessForm />
          </div>
        </section>
      </main>
    </div>
  );
}
