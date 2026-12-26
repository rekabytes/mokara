import { DAYS } from "@mokara/shared/limits";
import { SignJWT, jwtVerify } from "jose";
import { env } from "../env.ts";

export const TOKEN_LIFETIME_S = DAYS.session * 24 * 60 * 60;

// Dev fallback only — auth fails closed when no secret is set in prod.
const secret = new TextEncoder().encode(
  env.AUTH_SECRET || "dev-only-insecure-secret-change-me-in-prod-32b!"
);

// Production uses the __Host- prefix: browsers then reject the cookie outright
// unless it carries Secure and Path=/ and no Domain attribute, so the
// guarantees cookies.ts sets become browser-enforced rather than conventional.
// Dev keeps the plain name because the Secure flag cannot store over plain
// http. The frontend mirrors this exact condition in lib/cookies.ts.
export const COOKIE_NAME = env.ENV === "production" ? "__Host-mokara_token" : "mokara_token";

export interface Claims {
  sub: string; // userId
  username: string;
  jti: string; // session id — logout revokes this exact token (lib/sessions.ts)
}

export async function issueToken(userId: string, username: string): Promise<string> {
  return new SignJWT({ username })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(userId)
    .setJti(crypto.randomUUID())
    .setIssuedAt()
    .setExpirationTime(`${TOKEN_LIFETIME_S}s`)
    .sign(secret);
}

export type ParsedToken = Claims & { iat?: number; exp?: number };

export async function parseToken(token: string): Promise<ParsedToken | null> {
  try {
    const { payload } = await jwtVerify(token, secret);
    if (
      typeof payload.sub !== "string" ||
      typeof payload.username !== "string" ||
      typeof payload.jti !== "string"
    ) {
      return null;
    }
    return {
      sub: payload.sub,
      username: payload.username,
      jti: payload.jti,
      iat: typeof payload.iat === "number" ? payload.iat : undefined,
      exp: typeof payload.exp === "number" ? payload.exp : undefined,
    };
  } catch {
    return null;
  }
}
