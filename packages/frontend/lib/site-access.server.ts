import { z } from "zod";
import { getBackendUrl } from "./backend-url.server";
import { SITE_ACCESS_COOKIE } from "./cookies";

const accessSchema = z.object({ required: z.boolean(), granted: z.boolean() });

const OPEN_FOR_MS = 30_000;
const RETRY_AFTER_MS = 5_000;
let locked = false;
let openUntil = 0;

/** Whether this visitor may see pages. Only the backend knows the password.
 * If the backend can't answer, its last answer stands: a private site stays
 * locked, and a public one keeps serving pages. */
export async function hasSiteAccess(cookie: string | undefined): Promise<boolean> {
  if (Date.now() < openUntil) return true;
  try {
    const response = await fetch(`${getBackendUrl()}/api/site-access`, {
      headers: cookie ? { cookie: `${SITE_ACCESS_COOKIE}=${cookie}` } : {},
      cache: "no-store",
      signal: AbortSignal.timeout(3000),
    });
    if (!response.ok) throw new Error("Site access check failed");
    const access = accessSchema.parse(await response.json());
    locked = access.required;
    if (!locked) openUntil = Date.now() + OPEN_FOR_MS;
    return access.granted;
  } catch {
    if (!locked) openUntil = Date.now() + RETRY_AFTER_MS;
    return !locked;
  }
}
