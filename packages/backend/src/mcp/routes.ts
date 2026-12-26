import { base64Length, FILES, MiB } from "@mokara/shared/limits";
import { Hono } from "hono";
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { env } from "../env.ts";
import { handleMcpHttpError } from "./errors.ts";
import { authenticateAgent } from "./access.ts";
import { createMcpServer } from "./server.ts";
import { resolveLegacyCall } from "./legacy-calls.ts";
import { isAllowedMcpOrigin } from "./origin.ts";

export const mcpRoutes = new Hono();
mcpRoutes.use("*", async (c, next) => {
  c.header("Cache-Control", "no-store");
  if (!isAllowedMcpOrigin(c.req.header("Origin"), env.MCP_ALLOWED_ORIGINS))
    return c.json({ error: "mcp_origin_forbidden", message: "Origin is not allowed." }, 403);
  await next();
});
mcpRoutes.onError(handleMcpHttpError);
mcpRoutes.all("/", async (c) => {
  const principal = await authenticateAgent(c.req.header("Authorization"));
  if (c.req.method !== "POST") {
    c.header("Allow", "POST");
    return c.json(
      { error: "method_not_allowed", message: "This stateless endpoint accepts POST only." },
      405
    );
  }
  const { server, legacyTools } = createMcpServer(principal);
  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
    // Fits the largest UAT screenshot as base64, plus the rest of the call. Other tools still enforce their own, smaller file limits.
    maxRequestBodySize: base64Length(FILES.screenshotBytes) + MiB,
  });
  try {
    await server.connect(transport);
    const receive = transport.onmessage;
    transport.onmessage = (message, extra) =>
      receive?.(resolveLegacyCall(message, legacyTools), extra);
    const response = await transport.handleRequest(c.req.raw);
    return c.newResponse(response.body, response);
  } finally {
    await server.close();
  }
});
