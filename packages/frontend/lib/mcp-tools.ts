import { bytesText } from "@mokara/shared/format";
import { FILES } from "@mokara/shared/limits";

/** Every MCP tool Mokara offers, grouped by the permission it needs. Shared by the
 *  MCP guide and the Agents page; the backend test pins the registered count. */
const FILE = bytesText(FILES.agentFileBytes);

export const MCP_TOOL_GROUPS = [
  {
    title: "mDrive read",
    scope: "mokara:drive:read",
    tools: [
      ["list_drive_items", "Browse files and folders, or search them by name."],
      [
        "read_drive_file",
        "Read PDF text, view images, get file details or retrieve bounded byte chunks.",
      ],
    ],
  },
  {
    title: "mDrive upload",
    scope: "mokara:drive:upload",
    tools: [
      ["create_drive_folder", "Create a folder, optionally inside another folder."],
      [
        "upload_drive_file",
        `Upload an image or PDF up to ${FILE} using base64 and a stable request UUID.`,
      ],
    ],
  },
  {
    title: "Read",
    scope: "mokara:read",
    tools: [
      ["list_workspaces", "List approved workspaces you still belong to."],
      ["list_tasks", "List task summaries with search and filters."],
      [
        "get_task",
        "Read a whole task: description, people, steps, KPI bindings, attachment metadata and the GitHub link.",
      ],
      ["list_projects", "List projects, optionally including archived ones."],
      ["get_project", "Read a project and its tasks."],
      ["list_members", "List member names, IDs and roles, without emails or credentials."],
      ["list_comments", "Read a task’s comments and replies."],
      [
        "list_kpis",
        "List task-based KPIs with ownership and weighted progress. Business goals have separate tools.",
      ],
      ["get_analytics", "Read workspace activity and totals, or planned and actual task dates."],
      ["list_attachments", "List task or comment attachment metadata."],
      [
        "read_attachment",
        `Read attachment content in base64 chunks up to ${bytesText(FILES.agentChunkBytes)}.`,
      ],
      ["list_operations", "Inspect this connection’s write activity and uncertain outcomes."],
    ],
  },
  {
    title: "Create and edit",
    scope: "mokara:write",
    tools: [
      [
        "create_task",
        "Create a task with optional steps and GitHub publishing. Publishing also needs GitHub permission and an approved repository.",
      ],
      [
        "update_task",
        "Edit task fields, including the flag. Status changes on linked issues also need permission for the GitHub repository.",
      ],
      ["edit_steps", "Add, edit, complete or reorder task steps."],
      ["add_comment", "Add a comment or reply."],
      ["update_comment", "Edit a comment under normal ownership rules."],
      ["create_project", "Create a project."],
      ["update_project", "Edit a project."],
      ["create_kpi", "Create a task-based KPI, not a measured business goal."],
      ["update_kpi", "Edit a task-based KPI."],
      ["set_task_kpis", "Replace your KPI bindings on a task, respecting weight limits."],
      ["upload_attachment", `Upload an image or PDF up to ${FILE} to a task or comment.`],
    ],
  },
  {
    title: "Delete",
    scope: "mokara:delete",
    tools: [
      [
        "delete_item",
        "Delete a task, step, comment, project, KPI or attachment. Referenced projects are archived instead.",
      ],
    ],
  },
  {
    title: "GitHub",
    scope: "mokara:github",
    tools: [
      ["list_github_repositories", "List explicitly approved, currently accessible repositories."],
      ["list_github_issues", "List repository issues, excluding pull requests."],
      ["get_github_issue", "Read an issue by number."],
      ["publish_github_issue", "Create a GitHub issue from an existing Mokara task."],
      [
        "link_github_issue",
        "Link an existing issue to a task and enable synchronization, which may update issue state.",
      ],
      ["retry_github_sync", "Retry synchronization for a task’s linked issue."],
    ],
  },
  {
    title: "Business KPI reads",
    scope: "mokara:read",
    tools: [
      ["list_business_kpis", "List accessible measured goals, targets, dates and revisions."],
      [
        "get_business_kpi",
        "Read one goal: its definition and latest result, dated observations, check-in history or linked periods.",
      ],
    ],
  },
  {
    title: "Business KPI check-ins",
    scope: "mokara:write",
    tools: [
      [
        "record_business_kpi_check_in",
        "Record a requested absolute result with its observation date, source and expected revision. Existing goal permissions apply.",
      ],
    ],
  },
  {
    title: "Agent execution reads",
    scope: "mokara:read",
    tools: [
      ["get_agent_execution_capabilities", "Discover readiness, lease and synchronization rules."],
      ["list_ready_agent_tasks", "Discover explicitly ready tasks in a workspace or project."],
      ["get_agent_task", "Read full instructions, readiness, revision and current execution."],
      [
        "read_agent_task_snapshot",
        "Read large current instructions in revision-checked JSON chunks.",
      ],
      ["list_agent_task_changes", "Read the durable task and execution change feed."],
      ["list_agent_execution_history", "Read execution history, newest first."],
      ["read_agent_execution_snapshot", "Read immutable accepted instructions in JSON chunks."],
    ],
  },
  {
    title: "Authorize agent work",
    scope: "mokara:agent:manage",
    tools: [
      ["set_task_agent_readiness", "Explicitly authorize work or withdraw readiness."],
      ["set_task_agent_sync_paused", "Pause discovery without stopping an external process."],
      [
        "requeue_agent_task",
        "Explicitly authorize a new run after reviewing the previous outcome.",
      ],
      ["request_agent_execution_cancellation", "Request cancellation; wait for confirmation."],
    ],
  },
  {
    title: "Execute agent work",
    scope: "mokara:agent:execute",
    tools: [
      ["claim_agent_task", "Atomically claim one ready task for this connection and installation."],
      [
        "start_agent_execution",
        "Start a claimed execution after reading its accepted instructions.",
      ],
      ["renew_agent_execution_lease", "Renew ownership before the server-time lease expires."],
      ["report_agent_execution_progress", "Report progress without renewing the lease."],
      ["complete_agent_execution", "Save results without changing ordinary task status."],
      ["fail_agent_execution", "Record failure without automatically retrying work."],
      ["acknowledge_agent_execution_cancellation", "Confirm the external process has stopped."],
      ["release_agent_execution", "Release a claim; started work becomes an unknown outcome."],
    ],
  },
  {
    title: "Website UAT",
    scope: "mokara:uat",
    tools: [
      ["list_uat_flows", "List websites and their tests (UAT-1, UAT-2, …) with each latest run."],
      ["get_uat_flow", "Read a test’s start URL, numbered steps, expected results and runs."],
      ["report_uat_browser_check", "Report whether the agent can drive a real browser."],
      ["start_uat_run", "Start a run of a test, optionally from a later step."],
      ["report_uat_step", "Record one step’s result, with a screenshot and console notes."],
      ["finish_uat_run", "Finish a run; Mokara sets the outcome from the reported steps."],
    ],
  },
] as const;

export type McpToolGroup = (typeof MCP_TOOL_GROUPS)[number]["title"];
