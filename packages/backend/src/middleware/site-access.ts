import type { MiddlewareHandler } from "hono";
import { getCookie } from "hono/cookie";
import {
  SITE_ACCESS_COOKIE,
  hasSiteAccess,
  siteAccessRequired,
  skipsSiteAccess,
} from "../lib/site-access.ts";

/** Refuses API calls from anyone who hasn't entered DEV_ACCESS_PASSWORD. */
export const siteAccessGuard: MiddlewareHandler = async (c, next) => {
  if (
    siteAccessRequired() &&
    !skipsSiteAccess(c.req.method, c.req.path) &&
    !(await hasSiteAccess(getCookie(c, SITE_ACCESS_COOKIE)))
  ) {
    c.header("Cache-Control", "no-store");
    return c.json(
      { error: "site_access_required", message: "Reload the page and enter the site password." },
      403
    );
  }
  await next();
};
