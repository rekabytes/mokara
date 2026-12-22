import type { RegisteredTool } from "@modelcontextprotocol/sdk/server/mcp.js";
import {
  CallToolRequestSchema,
  type CallToolRequest,
  type JSONRPCMessage,
} from "@modelcontextprotocol/sdk/types.js";

export type LegacyTools = Map<string, RegisteredTool>;
type Args = NonNullable<CallToolRequest["params"]["arguments"]>;

const record = (value: unknown): Args =>
  value !== null && typeof value === "object" && !Array.isArray(value) ? { ...value } : {};
const deletion = (kind: string) => ["delete_item", (args: Args) => ({ ...args, kind })] as const;
const goalView = (view: string) =>
  ["get_business_kpi", (args: Args) => ({ ...args, view })] as const;

// Tools merged in 2026-12. Installed skills and running agents still know the
// old names, so each one maps to its replacement. Permissions apply to the
// replacement, and unknown arguments still fail its strict schema.
const RENAMED: Record<string, readonly [name: string, args: (args: Args) => Args]> = {
  get_kpi_progress: ["list_kpis", (args) => args],
  get_workspace_progress: ["get_analytics", (args) => ({ ...args, view: "schedule" })],
  search_drive_items: ["list_drive_items", (args) => args],
  get_drive_file: ["read_drive_file", (args) => ({ ...args, mode: "info" })],
  get_business_kpi_review: goalView("review"),
  list_business_kpi_history: goalView("history"),
  compare_business_kpi_periods: goalView("periods"),
  add_step: ["edit_steps", ({ data, ...args }) => ({ ...record(data), ...args, action: "add" })],
  update_step: [
    "edit_steps",
    ({ data, item_id, ...args }) => ({
      ...record(data),
      ...args,
      step_id: item_id,
      action: "update",
    }),
  ],
  reorder_steps: [
    "edit_steps",
    ({ data, ...args }) => ({ ...args, step_ids: record(data).ids, action: "reorder" }),
  ],
  delete_task: deletion("task"),
  delete_step: deletion("step"),
  delete_comment: deletion("comment"),
  delete_project: deletion("project"),
  delete_kpi: deletion("kpi"),
  delete_attachment: deletion("attachment"),
};

/** Points a call to a former tool name at its replacement. */
export function resolveLegacyCall(message: JSONRPCMessage, tools: LegacyTools): JSONRPCMessage {
  if (!("method" in message) || message.method !== "tools/call") return message;
  const call = CallToolRequestSchema.safeParse(message);
  if (!call.success) return message;
  const { name, arguments: args = {} } = call.data.params;
  const unlisted = tools.get(name);
  if (unlisted) unlisted.enabled = true;
  if (!Object.hasOwn(RENAMED, name)) return message;
  const [replacement, convert] = RENAMED[name]!;
  return {
    ...message,
    params: { ...message.params, name: replacement, arguments: convert(args) },
  };
}
