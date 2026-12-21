import { Hono } from "hono";
import { z } from "zod";
import type { Vars } from "../middleware/auth.ts";
import { validate } from "../lib/validate.ts";
import { uatFlowSchema, uatIssueSchema, uatWebsiteSchema } from "../lib/validation.ts";
import {
  UatError,
  createUatFlow,
  createUatWebsite,
  deleteUatFlow,
  deleteUatWebsite,
  fileUatIssue,
  uatFlow,
  uatOverview,
  uatRun,
  uatScreenshot,
  updateUatFlow,
  updateUatWebsite,
} from "../lib/uat.ts";

// Website UAT for the web app. Runs are started and reported only by agents
// over MCP (see mcp/uat-tools.ts); these routes manage flows and show results.
export const uatRoutes = new Hono<{ Variables: Vars }>();
uatRoutes.onError((error, c) => {
  if (error instanceof UatError)
    return c.json({ error: error.code, message: error.message }, error.status);
  throw error;
});
uatRoutes.use("/teams/:workspace/uat/*", async (c, next) => {
  c.header("Cache-Control", "private, no-store");
  await next();
});
uatRoutes.use("/teams/:workspace/uat", async (c, next) => {
  c.header("Cache-Control", "private, no-store");
  await next();
});

const workspace = z.object({ workspace: z.uuid() });
const websiteParams = workspace.extend({ website: z.uuid() });
const flowParams = workspace.extend({ flow: z.uuid() });
const runParams = workspace.extend({ run: z.uuid() });
const resultParams = runParams.extend({ position: z.coerce.number().int().min(1).max(50) });

uatRoutes.get("/teams/:workspace/uat", validate("param", workspace), async (c) =>
  c.json(await uatOverview(c.get("userId"), c.req.valid("param").workspace))
);

uatRoutes.post(
  "/teams/:workspace/uat/websites",
  validate("param", workspace),
  validate("json", uatWebsiteSchema),
  async (c) =>
    c.json(
      await createUatWebsite(c.get("userId"), c.req.valid("param").workspace, c.req.valid("json")),
      201
    )
);
uatRoutes.put(
  "/teams/:workspace/uat/websites/:website",
  validate("param", websiteParams),
  validate("json", uatWebsiteSchema),
  async (c) =>
    c.json(
      await updateUatWebsite(
        c.get("userId"),
        c.req.valid("param").workspace,
        c.req.valid("param").website,
        c.req.valid("json")
      )
    )
);
uatRoutes.delete(
  "/teams/:workspace/uat/websites/:website",
  validate("param", websiteParams),
  async (c) =>
    c.json(
      await deleteUatWebsite(
        c.get("userId"),
        c.req.valid("param").workspace,
        c.req.valid("param").website
      )
    )
);

uatRoutes.post(
  "/teams/:workspace/uat/flows",
  validate("param", workspace),
  validate("json", uatFlowSchema),
  async (c) =>
    c.json(
      await createUatFlow(c.get("userId"), c.req.valid("param").workspace, c.req.valid("json")),
      201
    )
);
uatRoutes.get("/teams/:workspace/uat/flows/:flow", validate("param", flowParams), async (c) =>
  c.json(await uatFlow(c.get("userId"), c.req.valid("param").workspace, c.req.valid("param").flow))
);
uatRoutes.put(
  "/teams/:workspace/uat/flows/:flow",
  validate("param", flowParams),
  validate("json", uatFlowSchema),
  async (c) =>
    c.json(
      await updateUatFlow(
        c.get("userId"),
        c.req.valid("param").workspace,
        c.req.valid("param").flow,
        c.req.valid("json")
      )
    )
);
uatRoutes.delete("/teams/:workspace/uat/flows/:flow", validate("param", flowParams), async (c) =>
  c.json(
    await deleteUatFlow(c.get("userId"), c.req.valid("param").workspace, c.req.valid("param").flow)
  )
);

uatRoutes.get("/teams/:workspace/uat/runs/:run", validate("param", runParams), async (c) =>
  c.json(await uatRun(c.get("userId"), c.req.valid("param").workspace, c.req.valid("param").run))
);
uatRoutes.get(
  "/teams/:workspace/uat/runs/:run/results/:position/screenshot",
  validate("param", resultParams),
  async (c) => {
    const { workspace: teamId, run, position } = c.req.valid("param");
    const shot = await uatScreenshot(c.get("userId"), teamId, run, position, c.req.raw.signal);
    c.header("Content-Type", shot.contentType);
    c.header("Content-Length", String(shot.size));
    c.header("X-Content-Type-Options", "nosniff");
    c.header("Content-Security-Policy", "default-src 'none'; frame-ancestors 'self'");
    return c.body(shot.body, 200);
  }
);
uatRoutes.post(
  "/teams/:workspace/uat/runs/:run/results/:position/issue",
  validate("param", resultParams),
  validate("json", uatIssueSchema),
  async (c) => {
    const { workspace: teamId, run, position } = c.req.valid("param");
    return c.json(
      await fileUatIssue(c.get("userId"), teamId, run, position, c.req.valid("json")),
      201
    );
  }
);
