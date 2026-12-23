import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { getCookie, setCookie } from "hono/cookie";
import { env, isProd } from "../env.ts";
import { safeEqual } from "../lib/admin-token.ts";
import {
  SITE_ACCESS_COOKIE,
  SITE_ACCESS_TTL_S,
  hasSiteAccess,
  issueSiteAccess,
  siteAccessRequired,
} from "../lib/site-access.ts";
import { validate } from "../lib/validate.ts";
import { siteAccessSchema } from "../lib/validation.ts";
import { authRateLimit } from "../middleware/auth-rate-limit.ts";

export const siteAccessRoutes = new Hono();

siteAccessRoutes.use("*", async (c, next) => {
  c.header("Cache-Control", "no-store");
  await next();
});

// The frontend asks this before it serves a page.
siteAccessRoutes.get("/", async (c) => {
  const required = siteAccessRequired();
  return c.json({
    required,
    granted: !required || (await hasSiteAccess(getCookie(c, SITE_ACCESS_COOKIE))),
  });
});

siteAccessRoutes.post(
  "/",
  async (c, next) => {
    if (!siteAccessRequired()) return c.json({ error: "not_found", message: "not found" }, 404);
    await next();
  },
  authRateLimit("siteAccess"),
  bodyLimit({
    maxSize: 4 * 1024,
    onError: (c) =>
      c.json({ error: "payload_too_large", message: "The request exceeds the allowed size." }, 413),
  }),
  validate("json", siteAccessSchema),
  async (c) => {
    if (!safeEqual(c.req.valid("json").password, env.DEV_ACCESS_PASSWORD))
      return c.json({ error: "site_password_incorrect", message: "Wrong password." }, 401);
    setCookie(c, SITE_ACCESS_COOKIE, await issueSiteAccess(), {
      httpOnly: true,
      secure: isProd,
      sameSite: "Lax",
      path: "/",
      maxAge: SITE_ACCESS_TTL_S,
    });
    return c.body(null, 204);
  }
);
