import "dotenv/config";
import { z } from "zod";
import { validBrowserOriginList } from "./lib/browser-origin.ts";

const EnvSchema = z
  .object({
    DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
    PORT: z.coerce.number().int().positive().default(4700),
    // Native MCP clients omit Origin; browser clients require an explicit origin.
    SUPPORT_ENCRYPTION_KEY: z.string().trim().default(""),
    SUPPORT_EMAIL_API_URL: z.string().trim().default(""),
    SUPPORT_EMAIL_API_KEY: z.string().trim().default(""),
    SUPPORT_EMAIL_FROM: z.string().trim().default(""),
    MCP_ALLOWED_ORIGINS: z.string().default(""),
    CORS_ALLOWED_ORIGINS: z.string().default("").refine(validBrowserOriginList, {
      message:
        "CORS_ALLOWED_ORIGINS must contain exact HTTP(S) origins, not wildcards, credentials or URL paths",
    }),
    // Empty by default so development boots without a .env value (jwt.ts falls
    // back to a labelled dev secret). The refine below makes "unset" fatal in
    // production instead — see the comment there.
    AUTH_SECRET: z.string().default(""),
    // Set only on a private deployment such as the dev site: visitors must enter
    // it before they can open any page. Empty means the site is public.
    DEV_ACCESS_PASSWORD: z
      .string()
      .trim()
      .max(200, "DEV_ACCESS_PASSWORD must be at most 200 characters")
      .default("")
      .refine(
        (value) => !value || value.length >= 8,
        "DEV_ACCESS_PASSWORD must be at least 8 characters"
      ),
    // Social sign-in uses separate credentials from repository integration.
    // Canonical frontend origin for browser request protection and OAuth.
    AUTH_PUBLIC_URL: z.string().trim().default(""),
    GOOGLE_AUTH_CLIENT_ID: z.string().trim().default(""),
    GOOGLE_AUTH_CLIENT_SECRET: z.string().trim().default(""),
    GITHUB_AUTH_CLIENT_ID: z.string().trim().default(""),
    GITHUB_AUTH_CLIENT_SECRET: z.string().trim().default(""),
    // Public registration requires Turnstile on hosted production instances.
    // Self-hosters/development opt in by configuring all three values.
    TURNSTILE_SITE_KEY: z.string().trim().default(""),
    TURNSTILE_SECRET_KEY: z.string().trim().default(""),
    TURNSTILE_HOSTNAMES: z.string().trim().default(""),
    // Shared ONLY with the frontend server to authenticate client-IP assertions.
    AUTH_PROXY_SECRET: z
      .string()
      .default("")
      .refine(
        (value) => !value || value.length >= 32,
        "AUTH_PROXY_SECRET must be at least 32 characters"
      ),
    // Session-revocation denylist (lib/sessions.ts). The default points at
    // docker-compose's exposed port so development boots with no .env value.
    // Unlike AUTH_SECRET there is no production refine here: a missing or dead
    // Redis in production is caught by connectRedis()'s fail-fast ping at
    // startup and by the middleware's fail-closed 503s at runtime.
    REDIS_URL: z.string().default("redis://127.0.0.1:6379"),
    ENV: z.enum(["development", "production"]).default("development"),
    // PRD-11 Phase 1.1: the deploy-mode signal for subscription caps.
    // `self_hosted` is the default because that is what the published images
    // are: a self-hoster gets unlimited everything with zero configuration
    // (open-core, no phone-home, no license check). Only the hosted deployment
    // sets DEPLOY_MODE=hosted, which is what turns the plan caps on.
    // Deliberately NOT derived from a payment credential — self_hosted must
    // read unlimited with zero billing config. (The Stripe integration that
    // Phase 2 mounts when `hosted` is a §6.1 decision recorded in PRD-11.)
    DEPLOY_MODE: z.enum(["hosted", "self_hosted"]).default("self_hosted"),
    // PRD-11 Phase 1.3: object storage for task attachments. Every field is
    // optional on purpose: an instance with no bucket answers
    // `attachments_disabled` and loses nothing else, which is what lets the
    // published image boot with zero storage config. Any S3-compatible service
    // works (R2, MinIO, Backblaze, Spaces, AWS).
    S3_ENDPOINT: z.string().default(""),
    S3_BUCKET: z.string().default(""),
    S3_REGION: z.string().default("auto"),
    S3_ACCESS_KEY_ID: z.string().default(""),
    S3_SECRET_ACCESS_KEY: z.string().default(""),
    // Path-style addressing (endpoint/bucket/key) is what MinIO and most
    // self-hosted gateways require; AWS and R2 accept both, but AWS has
    // deprecated it for new buckets. Default on — set it to exactly "0" for
    // real AWS. (Deliberately a string compare: z.coerce.boolean() would turn
    // "false" into true, which is the opposite of what an operator typed.)
    S3_FORCE_PATH_STYLE: z
      .string()
      .default("1")
      .transform((v) => v !== "0"),
    // PRD-11 Phase 2: Stripe billing. Every field optional on purpose — the
    // published image boots with no billing at all and answers
    // `billing_not_configured`; only a `hosted` deploy with both
    // secrets has billing. The secret key is a RESTRICTED key (checkout +
    // customers + subscriptions + portal, nothing else). Each price has its own
    // id, and an empty one only takes that option off sale. The plan a price
    // pays for comes from its lookup_key in lib/plans.ts, so rotating an id is
    // an env change only.
    STRIPE_SECRET_KEY: z.string().default(""),
    STRIPE_WEBHOOK_SECRET: z.string().default(""),
    // Starter monthly. It keeps its original name so existing deployments work.
    STRIPE_PRICE_STARTER: z.string().default(""),
    STRIPE_PRICE_STARTER_YEARLY: z.string().default(""),
    STRIPE_PRICE_PRO_MONTHLY: z.string().default(""),
    STRIPE_PRICE_PRO_YEARLY: z.string().default(""),
    // Optional GitHub App integration. All required values act as one switch;
    // a partial set disables only GitHub and produces an actionable warning.
    // The private key is base64 so deployment env parsers never have to retain
    // PEM newlines. User credentials are encrypted; installation tokens are ephemeral.
    GITHUB_APP_ID: z.string().default(""),
    GITHUB_APP_SLUG: z.string().default(""),
    GITHUB_APP_CLIENT_ID: z.string().default(""),
    GITHUB_APP_CLIENT_SECRET: z.string().default(""),
    GITHUB_APP_PRIVATE_KEY_BASE64: z.string().default(""),
    GITHUB_TOKEN_ENCRYPTION_KEY: z.string().default(""),
    GITHUB_CALLBACK_URL: z.string().default(""),
    GITHUB_PUBLIC_APP_URL: z.string().default(""),
    GITHUB_WEBHOOK_SECRET: z.string().default(""),
    // Operator console (packages/admin). Four values that turn the console on
    // as a unit — `adminConfigured` below is the single switch and every admin
    // route answers 404 without it, the way an unmounted feature should.
    //
    //   ADMIN_USERNAME / ADMIN_PASSWORD — the one operator login. Plain values
    //     in the environment (not a `users` row: the console is not a product
    //     account and must not be reachable by signing up). Compared
    //     constant-time in routes/admin.ts.
    //   ADMIN_TOKEN_SECRET — HS256 key for the console token. SHARED with
    //     packages/admin's .env on purpose: the admin app verifies the token
    //     the backend issued before it will serve a page, and the backend
    //     verifies the same token again on every API call. Two independent
    //     checks, one secret.
    //   ADMIN_URL_KEY — the secret in the login URL (`/login?key=…`). The admin
    //     app refuses to render the form without it and the backend refuses the
    //     login without it, so finding the form is not enough to try passwords.
    ADMIN_USERNAME: z.string().default(""),
    ADMIN_PASSWORD: z.string().default(""),
    ADMIN_TOKEN_SECRET: z.string().default(""),
    ADMIN_URL_KEY: z.string().default(""),
  })
  // Same posture as the frontend's getBackendUrl(): a missing production secret
  // is a failed deploy, not a warning. Without this, ENV=production with no
  // AUTH_SECRET boots happily and signs every HS256 JWT with jwt.ts's dev
  // fallback — which is committed to the repo, so anyone can mint a token for
  // any user id.
  .refine((v) => v.ENV !== "production" || v.AUTH_SECRET.length >= 32, {
    message:
      "AUTH_SECRET must be set to at least 32 characters when ENV=production (generate one with: openssl rand -base64 48)",
    path: ["AUTH_SECRET"],
  })
  .refine(
    (v) =>
      v.ENV !== "production" ||
      ![
        "change-me-to-a-32-byte-random-string-or-longer",
        "dev-only-insecure-secret-change-me-in-prod-32b!",
      ].includes(v.AUTH_SECRET),
    {
      message: "AUTH_SECRET must be freshly generated, not a published example or development key",
      path: ["AUTH_SECRET"],
    }
  );

export const env = EnvSchema.parse(process.env);
export const isProd = env.ENV === "production";
/** True only on our hosted instance; self-hosted reads everything unlimited. */
export const isHosted = env.DEPLOY_MODE === "hosted";

/**
 * Storage is "configured" only when all four coordinates are present.
 * Half-configured (a bucket with no keys) reads as unconfigured rather than
 * throwing at the first upload — see lib/storage.ts.
 */
export const storageConfigured =
  env.S3_ENDPOINT !== "" &&
  env.S3_BUCKET !== "" &&
  env.S3_ACCESS_KEY_ID !== "" &&
  env.S3_SECRET_ACCESS_KEY !== "";

/**
 * Billing is "configured" only on a hosted deploy with both Stripe secrets —
 * half-configured (a key with no webhook secret) reads as unconfigured, the
 * same posture as storageConfigured: a lying mount beats a broken one.
 * `billingRoutesMounted` gates index.ts; checkout sells Starter monthly,
 * so it additionally needs that price id (routes/billing.ts answers 409 without
 * it). The other prices are optional: see priceIdFor in lib/billing.ts.
 */
export const billingConfigured =
  isHosted && env.STRIPE_SECRET_KEY !== "" && env.STRIPE_WEBHOOK_SECRET !== "";
export const checkoutConfigured = billingConfigured && env.STRIPE_PRICE_STARTER !== "";

const githubRequired = [
  { name: "GITHUB_APP_ID", value: env.GITHUB_APP_ID },
  { name: "GITHUB_APP_SLUG", value: env.GITHUB_APP_SLUG },
  { name: "GITHUB_APP_CLIENT_ID", value: env.GITHUB_APP_CLIENT_ID },
  { name: "GITHUB_APP_CLIENT_SECRET", value: env.GITHUB_APP_CLIENT_SECRET },
  { name: "GITHUB_APP_PRIVATE_KEY_BASE64", value: env.GITHUB_APP_PRIVATE_KEY_BASE64 },
  { name: "GITHUB_CALLBACK_URL", value: env.GITHUB_CALLBACK_URL },
  { name: "GITHUB_TOKEN_ENCRYPTION_KEY", value: env.GITHUB_TOKEN_ENCRYPTION_KEY },
];

/** Empty means enabled or intentionally off; otherwise each string is actionable. */
export const githubConfigIssues: string[] = (() => {
  const missing = githubRequired.filter((item) => item.value === "").map((item) => item.name);
  if (missing.length === githubRequired.length) return [];
  if (missing.length > 0)
    return [`all GitHub App values are needed together — missing ${missing.join(", ")}`];
  if (
    !/^[A-Za-z0-9+/]{43}=$/.test(env.GITHUB_TOKEN_ENCRYPTION_KEY) ||
    Buffer.from(env.GITHUB_TOKEN_ENCRYPTION_KEY, "base64").length !== 32
  )
    return ["GITHUB_TOKEN_ENCRYPTION_KEY must be 32 random bytes encoded as base64"];
  try {
    const callback = new URL(env.GITHUB_CALLBACK_URL);
    if (isProd && callback.protocol !== "https:")
      return ["GITHUB_CALLBACK_URL must use HTTPS in production"];
  } catch {
    return ["GITHUB_CALLBACK_URL must be an absolute URL"];
  }
  if (env.GITHUB_PUBLIC_APP_URL !== "") {
    try {
      const publicUrl = new URL(env.GITHUB_PUBLIC_APP_URL);
      if (isProd && publicUrl.protocol !== "https:") {
        return ["GITHUB_PUBLIC_APP_URL must use HTTPS in production"];
      }
    } catch {
      return ["GITHUB_PUBLIC_APP_URL must be an absolute URL"];
    }
  }
  try {
    const key = Buffer.from(env.GITHUB_APP_PRIVATE_KEY_BASE64, "base64").toString("utf8");
    if (!key.includes("BEGIN") || !key.includes("PRIVATE KEY")) {
      return ["GITHUB_APP_PRIVATE_KEY_BASE64 does not decode to a PEM private key"];
    }
  } catch {
    return ["GITHUB_APP_PRIVATE_KEY_BASE64 is not valid base64"];
  }
  return [];
})();

export const githubConfigured =
  githubConfigIssues.length === 0 && githubRequired.every((item) => item.value !== "");

// Existing OAuth/publishing remains available without a webhook secret.
export const githubWebhookConfigured = githubConfigured && env.GITHUB_WEBHOOK_SECRET.length >= 32;

/**
 * The operator console is OPTIONAL, so its config is a flag and never a boot
 * failure — the opposite of AUTH_SECRET above, and deliberately so. A missing
 * AUTH_SECRET would make every product token forgeable, so that one has to be
 * fatal; a missing or weak ADMIN_* value only means the console does not exist,
 * which is already the fail-closed answer (every /api/admin path 404s). Taking
 * the whole API down over an optional console would be the worse failure.
 *
 * What is wrong, in words an operator can act on. Empty means "fine" — including
 * the all-four-empty case, where the console is off on purpose and there is
 * nothing to warn about.
 *
 * Floors apply in production only: a local password is allowed to be short and
 * typable, the same way AUTH_SECRET's floor is production-only.
 */
export const adminConfigIssues: string[] = (() => {
  const required = [
    { name: "ADMIN_USERNAME", value: env.ADMIN_USERNAME, min: 1 },
    { name: "ADMIN_PASSWORD", value: env.ADMIN_PASSWORD, min: isProd ? 8 : 1 },
    { name: "ADMIN_TOKEN_SECRET", value: env.ADMIN_TOKEN_SECRET, min: isProd ? 32 : 1 },
    { name: "ADMIN_URL_KEY", value: env.ADMIN_URL_KEY, min: isProd ? 16 : 1 },
  ];
  const missing = required.filter((r) => r.value === "").map((r) => r.name);
  if (missing.length === required.length) return []; // off on purpose
  if (missing.length > 0) {
    return [`all four ADMIN_* values are needed together — missing ${missing.join(", ")}`];
  }
  return required
    .filter((r) => r.value.length < r.min)
    .map((r) => `${r.name} must be at least ${r.min} characters (got ${r.value.length})`);
})();

/**
 * True when the console exists: all four ADMIN_* values present and none of them
 * too weak for this environment. Deliberately NOT gated on `isHosted` — a
 * self-hoster running their own instance is exactly the person who may want a
 * console, and nothing here phones home or touches a plan that money did not buy.
 */
export const adminConfigured =
  adminConfigIssues.length === 0 &&
  env.ADMIN_USERNAME !== "" &&
  env.ADMIN_PASSWORD !== "" &&
  env.ADMIN_TOKEN_SECRET !== "" &&
  env.ADMIN_URL_KEY !== "";
