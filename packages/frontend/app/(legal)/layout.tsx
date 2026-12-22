import type { Metadata } from "next";
import { cookies } from "next/headers";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { OPERATOR } from "@/lib/legal.server";
import { AUTH_COOKIE } from "@/lib/cookies";
import "@/components/site/reading.css";

// Public document shell: the same header and footer as the landing page, a
// reading column, and one title template so every document is "X · Mokara".
// No AmbientCanvas here — these pages are read, and a WebGL context buys
// nothing at 3am while someone is deciding whether to trust us.

export const metadata: Metadata = {
  title: { default: "Legal", template: `%s · ${OPERATOR.productName}` },
  description:
    "The terms, privacy practices and cookie handling that govern Mokara, published under Malaysian and international data-protection law.",
};

export default async function LegalLayout({ children }: { children: React.ReactNode }) {
  const hasSession = (await cookies()).has(AUTH_COOKIE);

  return (
    <div className="public-site flex min-h-dvh flex-col font-body">
      <a className="site-skip" href="#main">
        Skip to content
      </a>
      <SiteHeader hasSession={hasSession} />
      <div className="flex-1">{children}</div>
      <SiteFooter />
    </div>
  );
}
