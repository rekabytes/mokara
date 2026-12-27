import { kpiGoalRoutes } from "./routes/kpi-goals.ts";
import { uatRoutes } from "./routes/uat.ts";
import { changelogRoutes } from "./routes/changelog.ts";
import { agentSyncRoutes } from "./routes/agent-sync.ts";
import { startAgentLeaseWorker } from "./lib/agent-sync-worker.ts";
import { supportRoutes } from "./routes/support.ts";
import { supportPublicRoutes } from "./routes/support-public.ts";
import { startSupportEmailWorker } from "./lib/support-email.ts";
import { serve, type ServerType } from "@hono/node-server";
import { Hono } from "hono";
import { corsMiddleware } from "./middleware/cors.ts";
import { siteAccessGuard } from "./middleware/site-access.ts";
import { siteAccessRoutes } from "./routes/site-access.ts";
import { requestLogger } from "./middleware/request-log.ts";
import { authRequired, type Vars } from "./middleware/auth.ts";
import { authRoutes, meHandler, updateMe, setLastContainer, setTourState } from "./routes/auth.ts";
import { mcpOAuthRoutes } from "./mcp/oauth-routes.ts";
import { mcpOAuthMetadata } from "./mcp/oauth-metadata.ts";
import { mcpRoutes } from "./mcp/routes.ts";
import { mcpConnectionRoutes } from "./mcp/connections.ts";
import { mcpDeviceApprovalRoutes, mcpDeviceRoutes } from "./mcp/device.ts";
import { notificationRoutes } from "./routes/notifications.ts";
import { mountEventsRoute } from "./routes/events.ts";
import { teamRoutes } from "./routes/teams.ts";
import { invitationRoutes } from "./routes/invitations.ts";
import { taskRoutes } from "./routes/tasks.ts";
import { projectRoutes } from "./routes/projects.ts";
import { kpiRoutes } from "./routes/kpis.ts";
import { commentRoutes } from "./routes/comments.ts";
import { subtaskRoutes } from "./routes/subtasks.ts";
import { fileRoutes } from "./routes/files.ts";
import { startFileCleanupWorker } from "./lib/file-cleanup.ts";
import { attachmentRoutes } from "./routes/attachments.ts";
import { billingRoutes, billingWebhook } from "./routes/billing.ts";
import { adminRoutes } from "./routes/admin.ts";
import { analyticsRoutes } from "./routes/analytics.ts";
import { githubRoutes } from "./routes/github.ts";
import { githubWebhookRoutes } from "./routes/github-webhook.ts";
import { startGitHubSyncWorker } from "./lib/github-sync.ts";
import { startPlanLimitWorker } from "./lib/plan-limit-worker.ts";
import { validate } from "./lib/validate.ts";
import { updateMeSchema, lastContainerSchema, tourStateSchema } from "./lib/validation.ts";
import { env, adminConfigIssues, githubConfigIssues } from "./env.ts";
import { connectDB, disconnectDB } from "./db.ts";
import { isMalformedId } from "./lib/db-error.ts";
import { connectRedis, disconnectRedis } from "./redis.ts";
import { log } from "./lib/logger.ts";

// Dev-time restart hardening: tsx watch spawns the next child before the old
// one has fully drained, so a brief EADDRINUSE window is expected on restarts
// (and on `prisma generate` touching the watched client pre-exclude flag).
const BIND_RETRIES = 5;
const BIND_RETRY_MS = 300;

async function main() {
  // Warn before we even try the DB — only if it actually matters.
  if (!env.AUTH_SECRET) {
    log.warn("AUTH_SECRET not set");
  }

  // The operator console is optional, so a half-set or too-weak ADMIN_* block
  // disables it instead of failing the boot (see env.ts). Say exactly why —
  // otherwise "the console 404s" reads like a bug rather than a config answer.
  if (adminConfigIssues.length > 0) {
    log.warn(`admin console disabled — ${adminConfigIssues.join("; ")}`);
  }
  if (githubConfigIssues.length > 0) {
    log.warn(`GitHub integration disabled — ${githubConfigIssues.join("; ")}`);
  }

  // 1) Database — fail fast on connection issues.
  try {
    await connectDB();
  } catch {
    process.exit(1);
  }

  // 2) Redis — the session-revocation denylist; same fail-fast posture.
  try {
    await connectRedis();
  } catch {
    process.exit(1);
  }

  // 3) App
  const app = new Hono<{ Variables: Vars }>();

  app.onError((err, c) => {
    if (isMalformedId(err)) return c.json({ error: "not_found", message: "not found" }, 404);
    log.error(`unhandled ${c.req.method} ${c.req.path}`, err);
    return c.json({ error: "internal_error", message: "internal server error" }, 500);
  });

  app.use("*", corsMiddleware);
  app.use("*", requestLogger);

  app.get("/health", (c) => c.json({ status: "ok" }));

  const api = new Hono<{ Variables: Vars }>();
  api.use("*", siteAccessGuard);
  api.route("/site-access", siteAccessRoutes);
  api.route("/changelog", changelogRoutes);
  api.route("/auth", authRoutes);
  api.route("/support-public", supportPublicRoutes);
  // Agent credentials authenticate independently of browser cookies.
  api.route("/mcp/oauth", mcpOAuthRoutes);
  api.route("/mcp/device", mcpDeviceRoutes);
  api.route("/mcp", mcpRoutes);
  app.route("/.well-known", mcpOAuthMetadata);
  // The Stripe webhook is mounted BEFORE the authed sub-app on purpose: it
  // carries no session cookie — its signature is the authentication. Hono
  // composes in registration order, so the handler answers before
  // authRequired could reject it as unsigned-in.
  api.route("/billing", billingWebhook);
  api.route("/", githubWebhookRoutes);
  // The operator console mounts here for the same reason the webhook does: it
  // carries no user session. `/api/admin/login` is public (credentials + the
  // login-URL key), everything else under it authenticates with the console's
  // own Bearer token — so it must be matched before `authRequired` below could
  // reject it for having no cookie.
  api.route("/admin", adminRoutes);

  const authed = new Hono<{ Variables: Vars }>();
  authed.use("*", authRequired);
  authed.get("/me", meHandler);
  authed.route("/me/mcp-connections", mcpConnectionRoutes);
  authed.route("/me/mcp-device", mcpDeviceApprovalRoutes);
  authed.patch("/me", validate("json", updateMeSchema), async (c) =>
    c.json({ user: await updateMe(c.get("userId"), c.req.valid("json").display_name) })
  );
  // Owner (2026-09-06): the last-selected-container pointer. Fire-and-forget
  // from the client, hence a bare 204 — there is nothing to hand back.
  authed.put("/me/last-container", validate("json", lastContainerSchema), async (c) => {
    const ok = await setLastContainer(c.get("userId"), c.req.valid("json").team_id);
    if (!ok) {
      return c.json({ error: "forbidden", message: "not a member of this team" }, 403);
    }
    return c.body(null, 204);
  });
  // PRD-13: the first-run tour's dismissal. Fire-and-forget from the client (it
  // hides the overlay locally whether or not this lands), hence a bare 204.
  // Idempotent, and the enum has no null — nothing here can re-arm the tour.
  authed.patch("/me/onboarding", validate("json", tourStateSchema), async (c) => {
    await setTourState(c.get("userId"), c.req.valid("json").state);
    return c.body(null, 204);
  });
  authed.route("/notifications", notificationRoutes);
  mountEventsRoute(authed);
  authed.route("/teams", teamRoutes);
  authed.route("/invitations", invitationRoutes);
  authed.route("/", supportRoutes);
  authed.route("/", agentSyncRoutes);
  authed.route("/", taskRoutes);
  authed.route("/", commentRoutes);
  authed.route("/", subtaskRoutes);
  authed.route("/", attachmentRoutes);
  authed.route("/", fileRoutes);
  authed.route("/", billingRoutes);
  authed.route("/", analyticsRoutes);
  authed.route("/", projectRoutes);
  authed.route("/", kpiRoutes);
  authed.route("/", kpiGoalRoutes);
  authed.route("/", uatRoutes);
  authed.route("/", githubRoutes);

  api.route("/", authed);
  app.route("/api", api);

  // Keep unknown paths inside the same error envelope as every known API
  // failure. Without this, Hono's default plain-text 404 bypasses the
  // frontend's centralized error normalizer.
  app.notFound((c) => c.json({ error: "not_found", message: "route not found" }, 404));

  // 3) Listen — retry briefly on EADDRINUSE so a restart race with the
  //  previous (still-draining) process doesn't kill the new one.
  let server: ServerType | null = null;
  const startServer = (attempt: number): void => {
    // hostname is explicit (as in the jejak-athlete backend) rather than left to
    // Node's default: inside a container a bind to anything but 0.0.0.0 is
    // unreachable from Coolify's proxy, and the failure looks like a dead app.
    const next = serve({ fetch: app.fetch, port: env.PORT, hostname: "0.0.0.0" }, () => {
      log.ok("Server running");
    });
    next.on("error", (err: NodeJS.ErrnoException) => {
      if (err.code === "EADDRINUSE" && attempt < BIND_RETRIES) {
        log.warn(`port ${env.PORT} busy — retry ${attempt}/${BIND_RETRIES} in ${BIND_RETRY_MS}ms`);
        setTimeout(() => startServer(attempt + 1), BIND_RETRY_MS);
        return;
      }
      log.error(`failed to bind port ${env.PORT}`, err);
      process.exit(1);
    });
    server = next;
  };
  startServer(1);
  const stopGitHubSync = startGitHubSyncWorker();
  const stopFileCleanup = startFileCleanupWorker();
  const stopSupportEmail = startSupportEmailWorker();
  const stopAgentLeases = startAgentLeaseWorker();
  const stopPlanLimits = startPlanLimitWorker();

  // 4) Graceful shutdown — drop idle and live connections immediately so the
  //  listening socket frees before tsx watch's next child tries to bind.
  const shutdown = async (signal: string) => {
    log.warn(`${signal} received, stopping...`);
    const s = server;
    s?.close();
    // Narrowed: the Http2 variant of ServerType lacks closeAllConnections.
    if (s && "closeIdleConnections" in s) s.closeIdleConnections();
    if (s && "closeAllConnections" in s) s.closeAllConnections();
    await Promise.all([
      stopGitHubSync(),
      stopFileCleanup(),
      stopSupportEmail(),
      stopAgentLeases(),
      stopPlanLimits(),
    ]);
    await disconnectRedis();
    await disconnectDB();
    log.ok("Stopped");
    process.exit(0);
  };
  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));
}

main();
