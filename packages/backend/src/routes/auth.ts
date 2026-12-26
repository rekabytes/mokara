import { Hono } from "hono";
import type { Context } from "hono";
import { isUniqueViolation } from "../lib/db-error.ts";
import { prisma } from "../db.ts";
import {
  signUpSchema,
  loginSchema,
  changePasswordSchema,
  updateMeSchema,
} from "../lib/validation.ts";
import { validate } from "../lib/validate.ts";
import { hashPassword, verifyPassword } from "../lib/password.ts";
import { issueToken, parseToken } from "../lib/jwt.ts";
import { setAuthCookie, clearAuthCookie, readAuthCookie } from "../lib/cookies.ts";
import {
  revokeToken,
  revokeAllSessions,
  listSessions,
  revokeSessionById,
} from "../lib/sessions.ts";
import { authRequired } from "../middleware/auth.ts";
import { getTeamRole } from "../lib/team-membership.ts";
import { getRedis } from "../redis.ts";
import { log } from "../lib/logger.ts";
import type { TourState } from "@mokara/shared/options";
import { toMe } from "../lib/types.ts";
import { ensureUniqueSlug, slugify } from "../lib/slug.ts";
import type { Vars } from "../middleware/auth.ts";
import { env } from "../env.ts";
import { authRateLimit } from "../middleware/auth-rate-limit.ts";
import {
  consumeAuthLimit,
  signupProtection,
  verifySignupChallenge,
} from "../lib/auth-protection.ts";
import { socialAuthRoutes } from "./social-auth.ts";

export const authRoutes = new Hono<{ Variables: Vars }>();
authRoutes.route("/", socialAuthRoutes);

authRoutes.get("/signup-protection", (c) => {
  c.header("Cache-Control", "no-store");
  const protection = signupProtection(env);
  if (protection.required && !protection.configured) {
    return c.json(
      {
        error: "auth_protection_unavailable",
        message: "Registration verification is not configured.",
      },
      503
    );
  }
  return c.json({
    required: protection.required,
    site_key: protection.required ? protection.siteKey : null,
  });
});

authRoutes.post("/signup", authRateLimit("signup"), validate("json", signUpSchema), async (c) => {
  const { username, password, display_name, turnstile_token } = c.req.valid("json");
  const verification = await verifySignupChallenge(turnstile_token, env);
  if (verification === "unavailable") {
    return c.json(
      {
        error: "auth_protection_unavailable",
        message: "Registration verification is temporarily unavailable. Please try again.",
      },
      503
    );
  }
  if (verification === "invalid") {
    return c.json(
      { error: "verification_failed", message: "Please complete the verification again." },
      400
    );
  }

  const hash = await hashPassword(password);
  try {
    const u = await prisma.user.create({
      data: {
        username,
        passwordHash: hash,
        displayName: display_name && display_name.length > 0 ? display_name : null,
      },
    });
    // PRD-06: every account starts life with a private "Personal" workspace.
    // The frontend boot fallback stays only for legacy accounts that somehow
    // have no container at all.
    const slug = await ensureUniqueSlug(async (s) => {
      const found = await prisma.team.findUnique({ where: { slug: s }, select: { id: true } });
      return Boolean(found);
    }, slugify("Personal"));
    await prisma.$transaction(async (tx) => {
      const t = await tx.team.create({
        data: { name: "Personal", slug, ownerId: u.id, kind: "workspace" },
      });
      await tx.teamMember.create({
        data: { teamId: t.id, userId: u.id, role: "owner" },
      });
    });
    const token = await issueToken(u.id, u.username);
    setAuthCookie(c, token);
    return c.json({ user: toMe(u) }, 201);
  } catch (e) {
    if (isUniqueViolation(e, "users_username_key")) {
      return c.json({ error: "username_taken", message: "username already exists" }, 409);
    }
    throw e;
  }
});

authRoutes.post("/login", authRateLimit("login"), validate("json", loginSchema), async (c) => {
  const { username, password } = c.req.valid("json");

  // Account-wide as well as per-IP: rotating addresses must not grant an
  // unlimited password-guessing budget. Successes count too; no permanent lock.
  try {
    const retry = await consumeAuthLimit(
      getRedis(),
      "account",
      username,
      env.AUTH_SECRET || "mokara-local-auth-limits"
    );
    if (retry) {
      c.header("Retry-After", String(retry));
      return c.json(
        { error: "auth_rate_limited", message: "Too many attempts. Please try again later." },
        429
      );
    }
  } catch {
    return c.json(
      {
        error: "auth_protection_unavailable",
        message: "Sign-in protection is temporarily unavailable. Please try again.",
      },
      503
    );
  }

  const u = await prisma.user.findUnique({
    where: { username },
    select: {
      id: true,
      username: true,
      displayName: true,
      createdAt: true,
      passwordHash: true,
      usernameClaimed: true,
      tourState: true,
      tourResolvedAt: true,
    },
  });

  // Constant-ish response on any failure (don't leak whether the user exists).
  const fail = () =>
    c.json({ error: "invalid_credentials", message: "invalid username or password" }, 401);

  if (!u?.passwordHash) return fail();
  const ok = await verifyPassword(password, u.passwordHash);
  if (!ok) return fail();

  const token = await issueToken(u.id, u.username);
  setAuthCookie(c, token);
  return c.json({ user: toMe(u) });
});

authRoutes.post("/logout", async (c) => {
  const token = readAuthCookie(c);
  if (token) {
    const claims = await parseToken(token);
    // Best-effort revocation: if Redis is down the cookie is still cleared so
    // a user is never trapped signed in — and the unrevoked token buys
    // nothing during the outage, because every authed request 503s while the
    // middleware cannot consult the denylist.
    if (claims) {
      try {
        await revokeToken(getRedis(), claims);
      } catch {
        log.warn("logout could not reach Redis — token not revoked");
      }
    }
  }
  clearAuthCookie(c);
  return c.body(null, 204);
});

authRoutes.get("/me", meHandler);

// PRD-08: both routes guard themselves because /api/auth stays public (login
// and signup live there); only these two need the session.
authRoutes.post("/password", authRequired, validate("json", changePasswordSchema), async (c) => {
  const userId = c.get("userId");
  const { current_password, new_password } = c.req.valid("json");
  // One allowance per authenticated account, shared across devices/replicas.
  // Count successes too: refreshing a session must not reset this window.
  try {
    const retry = await consumeAuthLimit(
      getRedis(),
      "passwordChange",
      userId,
      env.AUTH_SECRET || "mokara-local-auth-limits"
    );
    if (retry) {
      c.header("Retry-After", String(retry));
      const minutes = Math.ceil(retry / 60);
      return c.json(
        {
          error: "auth_rate_limited",
          message: `Too many password change attempts. Try again in ${minutes} ${minutes === 1 ? "minute" : "minutes"}.`,
        },
        429
      );
    }
  } catch {
    log.warn("password change protection unavailable — failing closed");
    return c.json(
      {
        error: "auth_protection_unavailable",
        message: "Password change protection is temporarily unavailable. Please try again.",
      },
      503
    );
  }
  const u = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, username: true, passwordHash: true },
  });
  if (!u) {
    return c.json({ error: "lookup_failed", message: "user not found" }, 500);
  }
  if (!u.passwordHash) {
    return c.json(
      {
        error: "password_login_disabled",
        message: "This account uses social sign-in and has no password.",
      },
      400
    );
  }
  const ok = await verifyPassword(current_password, u.passwordHash);
  if (!ok) {
    return c.json({ error: "incorrect_password", message: "current password is incorrect" }, 401);
  }
  const hash = await hashPassword(new_password);
  // Floor first: a failure here revokes sessions without changing the password
  // (safe direction) — the other order would leave old sessions alive under a
  // new password.
  await revokeAllSessions(getRedis(), u.id);
  await prisma.user.update({ where: { id: u.id }, data: { passwordHash: hash } });
  // Stay signed in on this device: the fresh token's iat clears the new floor.
  const token = await issueToken(u.id, u.username);
  setAuthCookie(c, token);
  return c.body(null, 204);
});

authRoutes.post("/revoke-all", authRequired, async (c) => {
  await revokeAllSessions(getRedis(), c.get("userId"));
  clearAuthCookie(c);
  return c.body(null, 204);
});

// PRD-08: the Settings device list. `current` lets the UI tag the calling
// device; revoking that row behaves like a logout on the caller.
authRoutes.get("/sessions", authRequired, async (c) => {
  const userId = c.get("userId");
  const own = c.get("jti");
  const rows = await listSessions(getRedis(), userId);
  return c.json({
    sessions: rows.map(({ id, record }) => ({
      id,
      device: record.ua,
      created_at: new Date(record.iat * 1000).toISOString(),
      last_seen_at: new Date(record.seen * 1000).toISOString(),
      current: id === own,
    })),
  });
});

authRoutes.delete("/sessions/:id", authRequired, async (c) => {
  const target = c.req.param("id");
  if (target === undefined) {
    return c.json({ error: "not_found", message: "session not found" }, 404);
  }
  await revokeSessionById(getRedis(), c.get("userId"), target);
  return c.body(null, 204);
});

// PRD-08: profile updates ride the authed surface next to GET /me. The route
// (and its validate middleware) live in index.ts beside the GET mount — a
// standalone Context parameter cannot carry the validated-json type an inline
// handler infers — so this data-level helper is what the route calls.
export async function updateMe(userId: string, displayName: string | null) {
  const u = await prisma.user.update({
    where: { id: userId },
    data: { displayName },
    select: {
      id: true,
      username: true,
      displayName: true,
      createdAt: true,
      tourState: true,
      tourResolvedAt: true,
      passwordHash: true,
      usernameClaimed: true,
    },
  });
  return toMe(u);
}

// Owner (2026-09-06): last-selected-container pointer. Same inline-route +
// plain-helper shape as updateMe (a standalone Context cannot carry the
// validated-json type). Membership is the whole authorization story here —
// false means "not one of yours", which the route answers 403.
export async function setLastContainer(userId: string, teamId: string): Promise<boolean> {
  const role = await getTeamRole(userId, teamId);
  if (!role) return false;
  await prisma.user.update({
    where: { id: userId },
    data: { lastContainerId: teamId },
  });
  return true;
}

// PRD-13: the first-run tour's dismissal — the ONLY writer of users.tour_state.
// Idempotent: writing the state it already has is the same fact, not an error,
// so a retried fire-and-forget PATCH cannot fail. The timestamp rides along so
// a skip can be told from a completion in time; no visibility rule reads it.
export async function setTourState(userId: string, state: TourState): Promise<void> {
  await prisma.user.update({
    where: { id: userId },
    data: { tourState: state, tourResolvedAt: new Date() },
  });
}

// `me` lives on the authed surface; export the handler so index.ts can mount
// it there without re-fetching through the auth sub-app.
export async function meHandler(c: Context<{ Variables: Vars }>) {
  const userId = c.get("userId");
  const u = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      username: true,
      displayName: true,
      createdAt: true,
      tourState: true,
      tourResolvedAt: true,
      passwordHash: true,
      usernameClaimed: true,
    },
  });
  if (!u) {
    return c.json({ error: "lookup_failed", message: "user not found" }, 500);
  }
  return c.json({ user: toMe(u) });
}
