import Link from "next/link";
import { Fragment } from "react";
import { LEGAL_LINKS } from "@/lib/legal-links";

/**
 * The legal sentence used under the auth forms. Kept in one place so
 * the sign-up and login pages cannot disagree about which documents exist.
 */
export function LegalLinksLine({ lead }: { lead: string }) {
  return (
    <p className="auth-legal">
      {lead}{" "}
      {LEGAL_LINKS.map((doc, index) => (
        <Fragment key={doc.href}>
          {index > 0 && (index === LEGAL_LINKS.length - 1 ? " and " : ", ")}
          <Link href={doc.href}>{doc.nav}</Link>
        </Fragment>
      ))}
      .
    </p>
  );
}
