import { createHmac } from "node:crypto";
import { SignJWT, jwtVerify } from "jose";
import { env, isProd } from "../env.ts";

// One shared password in front of a private deployment, such as the dev site.
// It is separate from user accounts: people still log in after entering it.

export const SITE_ACCESS_TTL_S = 30 * 24 * 60 * 60; // 30 days

// The frontend mirrors this name in lib/cookies.ts.
export const SITE_ACCESS_COOKIE = isProd ? "__Host-mokara_site_access" : "mokara_site_access";

export const siteAccessRequired = () => env.DEV_ACCESS_PASSWORD !== "";

/** Derived from the password, so changing it locks out everyone who used the old one. */
const signingKey = () =>
  createHmac("sha256", env.AUTH_SECRET || "mokara-local-site-access")
    .update(`site-access\n${env.DEV_ACCESS_PASSWORD}`)
    .digest();

export async function issueSiteAccess(): Promise<string> {
  return new SignJWT()
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${SITE_ACCESS_TTL_S}s`)
    .sign(signingKey());
}

export async function hasSiteAccess(token: string | undefined): Promise<boolean> {
  if (!token) return false;
  try {
    await jwtVerify(token, signingKey(), { algorithms: ["HS256"] });
    return true;
  } catch {
    return false;
  }
}

/** Callers that cannot type a password and prove who they are another way:
 * webhook signatures, the admin console's own login, or an agent's token.
 * Agents still get that token from an approval page behind the password. */
export function skipsSiteAccess(method: string, path: string): boolean {
  return (
    path === "/api/site-access" ||
    path === "/api/billing/webhook" ||
    path === "/api/integrations/github/webhook" ||
    path === "/api/admin" ||
    path.startsWith("/api/admin/") ||
    path === "/api/mcp" ||
    path === "/api/mcp/" ||
    /^\/api\/mcp\/oauth\/(register|token|revoke)$/.test(path) ||
    /^\/api\/mcp\/device\/(start|token)$/.test(path) ||
    // The frontend server reads a ticket form's public settings without a visitor's cookie.
    (method === "GET" && /^\/api\/support-public\/sites\/[^/]+$/.test(path))
  );
}
