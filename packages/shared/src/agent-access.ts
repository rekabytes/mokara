// What an agent may be allowed to do. The server grants these permissions, and the
// consent screens, Settings and the guide describe them.
export const MCP_SCOPES = [
  "mokara:read",
  "mokara:write",
  "mokara:delete",
  "mokara:github",
  "mokara:drive:read",
  "mokara:drive:upload",
  "mokara:agent:manage",
  "mokara:agent:execute",
  "mokara:uat",
] as const;
export type McpScope = (typeof MCP_SCOPES)[number];
export const MCP_PERMISSIONS = [
  {
    scope: "mokara:agent:manage",
    short: "agent manage",
    title: "Authorize agent work",
    description:
      "Mark tasks Ready for agent, withdraw readiness, request cancellation and requeue work. Editing or reading a task alone does not authorize execution.",
  },
  {
    scope: "mokara:agent:execute",
    short: "agent execute",
    title: "Execute ready tasks",
    description:
      "Claim tasks a user marked ready. Start work, renew claims and report progress or results for this installation. This permission does not mark tasks ready.",
  },
  {
    scope: "mokara:uat",
    short: "website UAT",
    title: "Run website UAT",
    description:
      "Read website tests, record runs, step results and screenshots, and report the agent's browser check. Can file or comment on GitHub issues for tests that opt in.",
  },
  {
    scope: "mokara:drive:read",
    short: "mDrive read",
    title: "Read mDrive files",
    description:
      "Browse and search folders, read PDF text, and view images in selected workspaces. File contents may contain private team information.",
  },
  {
    scope: "mokara:drive:upload",
    short: "mDrive upload",
    title: "Upload to mDrive",
    description:
      "Create folders and upload images or PDFs to selected workspaces using the owner’s shared storage. Does not permit moving or deleting files.",
  },
  {
    scope: "mokara:read",
    short: "read",
    title: "Read workspace data",
    description:
      "Read tasks, steps, comments, projects, KPIs, progress and attachments in selected workspaces.",
  },
  {
    scope: "mokara:write",
    short: "write",
    title: "Create and edit work",
    description:
      "Create and edit tasks, steps, comments, projects and KPIs; assign tasks, set dates and upload attachments. Existing ownership rules still apply.",
  },
  {
    scope: "mokara:delete",
    short: "delete",
    title: "Allow deletions",
    description:
      "Delete tasks and eligible steps, comments, projects, KPIs and attachments when you explicitly ask the agent to do so.",
  },
  {
    scope: "mokara:github",
    short: "GitHub",
    title: "Use active GitHub repositories",
    description:
      "Read issues, publish tasks as issues and link existing issues. Access follows your active repositories, including those you activate later. Linking can change an issue's state.",
  },
] satisfies { scope: McpScope; short: string; title: string; description: string }[];
// Presets cover the common cases. Detailed checkboxes stay available below them.
export const MCP_PRESETS = [
  {
    id: "read",
    title: "Read only",
    description: "Look up tasks, projects and KPIs. The agent cannot change anything.",
    scopes: ["mokara:read"],
  },
  {
    id: "tasks",
    title: "Tasks",
    description: "Read, create and edit tasks, steps and comments. No deleting.",
    scopes: ["mokara:read", "mokara:write"],
  },
  {
    id: "tasks-github",
    title: "Tasks + GitHub",
    description: "Everything in Tasks, plus issues in your active GitHub repositories.",
    scopes: ["mokara:read", "mokara:write", "mokara:github"],
    recommended: true,
  },
] satisfies {
  id: string;
  title: string;
  description: string;
  scopes: McpScope[];
  recommended?: boolean;
}[];
export function matchingPreset(scopes: readonly McpScope[]) {
  return MCP_PRESETS.find(
    (preset) =>
      preset.scopes.length === scopes.length &&
      preset.scopes.every((scope) => scopes.includes(scope))
  );
}
