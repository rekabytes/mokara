import {
  goal as businessGoal,
  list as businessGoals,
  result as businessGoalResult,
  history as businessGoalHistory,
  review as businessGoalReview,
  periods as businessGoalPeriods,
} from "./fixtures/kpi-goals.mjs";
import { releases } from "../../backend/src/routes/changelog.ts";
import { test } from "node:test";
import assert from "node:assert/strict";
import { api } from "../lib/api.ts";
import { asBoardTask } from "../app/(app)/tasks/task-format.ts";
import { toMe, toTask, toTeam, toComment, toProject, toKpi } from "../../backend/src/lib/types.ts";

const date = new Date("2026-10-11T00:00:00Z");
const user = toMe({
  id: "u",
  username: "kai",
  displayName: null,
  createdAt: date,
  passwordHash: null,
  usernameClaimed: false,
  tourState: null,
  tourResolvedAt: null,
});
const task = toTask({
  id: "t",
  teamId: "w",
  title: "Task",
  description: null,
  status: "todo",
  priority: "medium",
  projectId: null,
  size: 4,
  sizeReason: "Five screens",
  startDate: new Date(0),
  dueDate: null,
  flagged: false,
  createdAt: date,
  updatedAt: date,
});
const team = toTeam(
  {
    id: "w",
    name: "Workspace",
    slug: "workspace",
    ownerId: "u",
    kind: "workspace",
    logoKey: null,
    createdAt: date,
  },
  1,
  null
);
const comment = toComment({
  id: "c",
  taskId: "t",
  authorId: "u",
  author: { id: "u", username: "kai", displayName: null, createdAt: date },
  parentId: null,
  body: "Comment",
  createdAt: date,
  updatedAt: date,
});
const project = toProject({
  id: "p",
  teamId: "w",
  ownerId: "u",
  owner: { username: "kai" },
  scope: "team",
  name: "Project",
  color: null,
  archived: false,
  createdAt: date,
  updatedAt: date,
});
const kpi = toKpi({
  id: "k",
  teamId: "w",
  ownerId: "u",
  owner: { username: "kai" },
  name: "KPI",
  createdAt: date,
  updatedAt: date,
});
const invitation = {
  id: "i",
  team_id: "w",
  inviter_id: "u",
  invitee_username: "friend",
  status: "pending",
  created_at: date.toISOString(),
  expires_at: date.toISOString(),
  responded_at: null,
};
const caps = { members: null, teams: null, storage_bytes: null, file_bytes: null };
const integration = {
  configured: false,
  sync_configured: false,
  repository_limit: 3,
  connection: null,
};
const githubIssue = {
  status: "creating",
  repository_id: "r",
  repository_full_name: "org/repo",
  issue_number: null,
  issue_url: null,
  created_by_user_id: null,
  last_error_code: null,
  sync_status: "idle",
  sync_error_code: null,
  last_synced_at: null,
};
const attachment = {
  id: "a",
  task_id: null,
  filename: "file.pdf",
  size_bytes: 1,
  content_type: "application/pdf",
  uploader: { id: "u", username: "kai", display_name: null },
  created_at: date.toISOString(),
};
const subtask = { id: "s", title: "Step", done: false, position: 0 };
const url = { url: "https://github.com/login/oauth/authorize?state=test" };
const mcpConnection = {
  id: "11111111-1111-4111-8111-111111111111",
  name: "Agent",
  workspace_ids: ["22222222-2222-4222-8222-222222222222"],
  created_at: date.toISOString(),
  expires_at: date.toISOString(),
  revoked_at: null,
  access: "read",
  scopes: ["mokara:read"],
  repository_ids: [],
  repository_access: "none",
};
const libraryFolder = {
  id: "f",
  parent_id: null,
  name: "Project",
  creator_name: "Kai",
  created_at: date.toISOString(),
  trashed_at: null,
  can_manage: true,
};
const libraryFile = {
  id: "file",
  folder_id: null,
  name: "Plan.pdf",
  uploader_name: "Kai",
  size_bytes: 100,
  content_type: "application/pdf",
  created_at: date.toISOString(),
  trashed_at: null,
  can_manage: true,
};
const supportSite = {
  id: "site",
  name: "Northline",
  origins: ["https://shop.example.test"],
  accent: "#6366f1",
  greeting: "Report an issue",
  enabled: true,
  form_url: "https://app.example.test/ticket-form/site",
};
const supportTicket = {
  id: "ticket",
  reference: "MK-TEST",
  site_id: "site",
  subject: "Invoice",
  details: "Download failed",
  request_type: "Report a bug",
  area: "Orders",
  customer_name: "Aisha",
  customer_email: "aisha@example.test",
  status: "open",
  priority: "medium",
  assignee_id: null,
  task_id: null,
  created_at: "2026-10-17",
  updated_at: "2026-10-17",
};
const uatWebsite = {
  id: "site",
  name: "Staging",
  base_url: "https://staging.example.test",
  environment: "staging",
  created_at: "2026-12-12T00:00:00.000Z",
};
const uatRunSummary = {
  id: "run",
  number: 1,
  status: "failed",
  from_step: 1,
  agent: "Claude Code",
  started_at: "2026-12-12T00:00:00.000Z",
  finished_at: "2026-12-12T00:01:00.000Z",
  total: 2,
  passed: 1,
  failed: 1,
  blocked: 0,
  skipped: 0,
  failed_step: 2,
};
const uatStep = { position: 1, action: "Open the sign-in page", expected: "The form shows" };
const uatFlow = {
  id: "flow",
  number: 1,
  key: "UAT-1",
  name: "Sign in",
  website_id: "site",
  start_path: "/login",
  start_url: "https://staging.example.test/login",
  step_count: 1,
  github_repository_id: null,
  auto_file_issues: false,
  open_issue: null,
  latest_run: uatRunSummary,
  updated_at: "2026-12-12T00:00:00.000Z",
};
const uatFlowDetail = {
  flow: { ...uatFlow, website: uatWebsite, steps: [uatStep], runs: [uatRunSummary] },
};
const uatIssue = {
  status: "filed",
  number: 7,
  url: "https://github.com/team/repo/issues/7",
  error: null,
};
const uatFlowDraft = {
  website_id: "site",
  name: "Sign in",
  start_path: "/login",
  steps: [{ action: "Open the sign-in page", expected: "The form shows" }],
  github_repository_id: null,
  auto_file_issues: false,
};
const uatWebsiteDraft = {
  name: "Staging",
  base_url: "https://staging.example.test",
  environment: "staging",
};

const cases = [
  ["listKpiGoals", [businessGoal.team_id], businessGoals],
  ["createKpiGoal", [businessGoal.team_id, {}], businessGoalResult],
  ["updateKpiGoal", [businessGoal.team_id, businessGoal.id, {}], businessGoalResult],
  ["checkInKpiGoal", [businessGoal.team_id, businessGoal.id, {}], businessGoalResult],
  ["kpiGoalHistory", [businessGoal.team_id, businessGoal.id], businessGoalHistory],
  ["kpiGoalReview", [businessGoal.team_id, businessGoal.id], businessGoalReview],
  ["kpiGoalPeriods", [businessGoal.team_id, businessGoal.id], businessGoalPeriods],
  ["createKpiPeriod", [businessGoal.team_id, businessGoal.id, {}], businessGoalResult],
  ["changelog", [], { releases }],
  [
    "agentTask",
    ["w", "t"],
    {
      task: {},
      ready: false,
      paused: false,
      revision: "1",
      execution: null,
      new_information: false,
      history: [],
      next_history_cursor: null,
    },
  ],
  [
    "agentCommand",
    [{ workspace_id: "w", task_id: "t", request_id: "r", action: "cancel" }],
    { task_id: "t", revision: "2", ready: false, paused: false },
  ],
  ["agentHistory", ["w", "t"], { items: [], next_cursor: null }],
  [
    "supportSites",
    ["w"],
    {
      sites: [supportSite],
      owner: true,
      configured: true,
      usage: { sites: 1, site_limit: 1, tickets: 1, ticket_limit: 100 },
    },
  ],
  ["saveSupportSite", ["w", supportSite], { site: supportSite }],
  ["supportTickets", ["w", "open"], { tickets: [supportTicket], next_cursor: null }],
  [
    "supportTicket",
    ["w", "ticket"],
    {
      ticket: supportTicket,
      messages: [],
      attachments: [],
      next_cursor: null,
      email_status: "queued",
    },
  ],
  ["patchSupportTicket", ["w", "ticket", { status: "resolved" }], { ok: true }],
  [
    "replySupportTicket",
    ["w", "ticket", { request_id: "r", body: "Reply", internal: false }],
    { ok: true },
  ],
  ["supportTicketTask", ["w", "ticket"], { task_id: "t" }],
  [
    "submitSupportTicket",
    ["site", {}],
    { ticket: supportTicket, ticket_url: "https://app.example.test/support-ticket/ticket#private" },
  ],
  [
    "publicSupportTicket",
    ["ticket", "private"],
    {
      ticket: {
        id: "ticket",
        reference: "MK-TEST",
        subject: "Invoice",
        details: "Download failed",
        status: "open",
        created_at: "2026-10-17",
      },
      site_name: "Northline",
      site_accent: "#0f766e",
      site_button_text_color: null,
      messages: [],
      attachments: [],
      next_cursor: null,
    },
  ],
  ["publicSupportReply", ["ticket", "private", { body: "Reply" }], { ok: true }],
  [
    "uploadSupportFile",
    ["ticket", "private", "upload", new File(["file"], "file.png")],
    { ok: true },
  ],
  [
    "listFiles",
    ["w"],
    {
      files: [libraryFile],
      folders: [{ ...libraryFolder, item_count: 2 }],
      total: 1,
      page: 1,
      page_size: 40,
      role: "owner",
      storage_configured: true,
      trash_days: 30,
      usage: {
        account_used_bytes: 100,
        account_limit_bytes: 1024,
        workspace_used_bytes: 100,
        file_limit_bytes: 500,
      },
    },
  ],
  ["createFolder", ["w", "Project", null], { folder: libraryFolder }],
  ["updateFolder", ["w", "f", { name: "Project" }], { folder: libraryFolder }],
  ["updateFile", ["w", "file", { name: "Plan.pdf" }], { file: libraryFile }],
  ["manageFileItem", ["w", "files", "file", "trash"], { ok: true }],
  [
    "uatOverview",
    ["w"],
    {
      websites: [uatWebsite],
      flows: [uatFlow],
      agent_checks: [
        {
          connection_id: "c",
          connection_name: "Claude Code on laptop",
          mine: true,
          agent: "Claude Code",
          browser_tool: "Claude in Chrome",
          ready: true,
          detail: "Browser tools found",
          checked_at: "2026-12-12T00:00:00.000Z",
        },
      ],
    },
  ],
  ["createUatWebsite", ["w", uatWebsiteDraft], { website: uatWebsite }],
  ["updateUatWebsite", ["w", "site", uatWebsiteDraft], { website: uatWebsite }],
  ["deleteUatWebsite", ["w", "site"], { completed: true }],
  ["createUatFlow", ["w", uatFlowDraft], uatFlowDetail],
  ["updateUatFlow", ["w", "flow", uatFlowDraft], uatFlowDetail],
  ["deleteUatFlow", ["w", "flow"], { completed: true }],
  ["uatFlow", ["w", "flow"], uatFlowDetail],
  [
    "uatRun",
    ["w", "run"],
    {
      run: {
        ...uatRunSummary,
        flow_id: "flow",
        start_url: "https://staging.example.test/login",
        summary: "Step 2 failed",
        steps: [uatStep, { position: 2, action: "Sign in", expected: "The board opens" }],
        results: [
          {
            position: 2,
            status: "failed",
            note: "An error banner appeared",
            observed_url: "https://staging.example.test/login",
            has_screenshot: true,
            box: { x: 10, y: 20, width: 300, height: 40 },
            log: ["clicked Sign in"],
            issue: uatIssue,
            created_at: "2026-12-12T00:01:00.000Z",
          },
        ],
      },
    },
  ],
  ["fileUatIssue", ["w", "run", 2, { repository_id: "repo", mode: "new" }], { issue: uatIssue }],
  ["listMcpRepositories", [], { repositories: [] }],
  ["listMcpActivity", [], { activity: [] }],
  [
    "mcpConsent",
    ["request"],
    {
      client: {
        id: mcpConnection.id,
        name: "Agent",
        redirect_uri: "https://agent.example/callback",
      },
      scope: "mokara:read",
      requested_scopes: ["mokara:read"],
      repositories: [],
      expires_in_days: 30,
      workspaces: [{ id: mcpConnection.workspace_ids[0], name: "Workspace" }],
    },
  ],
  [
    "approveMcp",
    [{ request: "request", approve: true, workspace_ids: mcpConnection.workspace_ids }],
    { url: "http://127.0.0.1:5000/callback?code=test" },
  ],
  [
    "mcpDevice",
    ["BCDF-GHJK"],
    {
      user_code: "BCDF-GHJK",
      machine: "laptop",
      agents: [{ id: "codex", name: "Codex" }],
      expires_in: 540,
      connection_days: 90,
      workspaces: [{ id: mcpConnection.workspace_ids[0], name: "Workspace" }],
    },
  ],
  [
    "decideMcpDevice",
    [
      {
        code: "BCDF-GHJK",
        approve: true,
        workspace_ids: mcpConnection.workspace_ids,
        scopes: ["mokara:read", "mokara:write"],
      },
    ],
    { status: "approved", agents: 1 },
  ],
  ["listMcpConnections", [], { connections: [mcpConnection] }],
  [
    "createMcpConnection",
    [{ name: "Agent", workspace_ids: mcpConnection.workspace_ids, expires_in_days: 30 }],
    { connection: mcpConnection, token: `mk_mcp_${"a".repeat(43)}` },
  ],
  ["revokeMcpConnection", [mcpConnection.id], undefined],
  ["socialProviders", [], { providers: [{ provider: "google", enabled: true }] }],
  ["socialConnections", [], { connections: [] }],
  ["startSocial", ["google", { intent: "login" }], url],
  ["claimUsername", ["kai"], { user }],
  ["pendingSocial", [], { provider: "google", email: "user@example.com", display_name: "Kai" }],
  ["completeSocial", [{}], { user, redirect: "/tasks" }],
  ["signupProtection", [], { required: false, site_key: null }],
  ["signUp", [{ username: "kai", password: "example" }], { user }],
  ["login", [{ username: "kai", password: "example" }], { user }],
  ["openSite", ["example"], undefined],
  ["logout", [], undefined],
  ["listNotifications", [], { notifications: [], unread_count: 0 }],
  ["markNotificationsRead", [null], { marked: 1 }],
  ["changePassword", [{}], undefined],
  ["revokeAllSessions", [], undefined],
  [
    "listSessions",
    [],
    {
      sessions: [
        { id: "session", device: "Browser", created_at: "now", last_seen_at: "now", current: true },
      ],
    },
  ],
  ["revokeSession", ["session"], undefined],
  ["updateMe", [{ display_name: null }], { user }],
  ["me", [], { user }],
  ["patchTourState", ["skipped"], undefined],
  [
    "getBilling",
    [],
    {
      plan: "free",
      billing_configured: false,
      checkout_configured: false,
      has_subscription: false,
      period_end: null,
      grace_until: null,
      caps,
      plans: { free: caps },
    },
  ],
  ["startCheckout", ["w", { plan: "starter", interval: "monthly" }], url],
  ["billingPortal", [], url],
  ["syncBilling", [], undefined],
  ["getGitHubIntegration", [], integration],
  ["connectGitHub", [], url],
  ["installGitHub", [], url],
  ["refreshGitHub", [], { ...integration, repository_limit: null }],
  ["disconnectGitHub", [], undefined],
  ["setGitHubRepositories", [[]], integration],
  ["retryGitHubSync", ["t"], task],
  ["publishGitHubIssue", ["t", "r"], { github_issue: githubIssue }],
  ["createTeam", [{ name: "Workspace" }], { team }],
  ["listTeams", [], { teams: [{ ...team, role: "owner" }], last_container_id: null }],
  ["setLastContainer", ["w"], undefined],
  [
    "getTeam",
    ["w"],
    {
      team,
      role: "owner",
      members: [
        { user_id: "u", username: "kai", display_name: null, role: "owner", joined_at: "now" },
      ],
      invitations: [invitation],
    },
  ],
  ["leaveTeam", ["w"], undefined],
  ["inviteToTeam", ["w", { username: "friend" }], { invitation }],
  ["listInvitations", [], { invitations: [invitation] }],
  [
    "respondToInvitation",
    ["i", "accept"],
    { invitation_id: "i", status: "accepted", team_id: "w" },
  ],
  ["getTask", ["t"], task],
  ["listTeamTasks", ["w"], [task]],
  ["createTeamTask", ["w", { title: "Task" }], task],
  ["listProjects", ["w"], { projects: [project] }],
  ["createProject", ["w", { name: "Project" }], { project }],
  ["updateProject", ["p", {}], { project }],
  ["deleteProject", ["p"], undefined],
  ["listKpis", ["w"], { kpis: [kpi] }],
  ["createKpi", ["w", { name: "KPI" }], { kpi }],
  ["updateKpi", ["k", {}], { kpi }],
  ["deleteKpi", ["k"], undefined],
  ["getKpiProgress", ["w"], { kpis: [] }],
  ["setTaskKpis", ["t", []], task],
  ["updateTask", ["t", {}], task],
  ["deleteTask", ["t"], undefined],
  ["flagTask", ["t"], task],
  ["listComments", ["t"], { comments: [comment] }],
  ["createComment", ["t", "Comment"], { comment }],
  ["updateComment", ["c", "Comment"], { comment }],
  ["deleteComment", ["c"], undefined],
  ["createSubtask", ["t", "Step"], { subtask }],
  ["updateSubtask", ["s", {}], { subtask }],
  ["deleteSubtask", ["s"], undefined],
  ["orderSubtasks", ["t", ["s"]], undefined],
  ["listAttachments", ["t"], { attachments: [attachment] }],
  ["deleteAttachment", ["a"], undefined],
  ["listCommentAttachments", ["c"], { attachments: [attachment] }],
  ["setTeamLogo", ["w", new File(["file"], "logo.png")], { team }],
  ["removeTeamLogo", ["w"], { team }],
  [
    "getAnalytics",
    ["w", 30],
    { range: 30, series: [], totals: { open: 0, in_progress: 0, completed: 0, canceled: 0 } },
  ],
  [
    "getProgress",
    ["w"],
    {
      tasks: [
        {
          id: "t",
          title: "Task",
          status: "todo",
          created_at: "now",
          started_at: null,
          size: null,
          start_date: null,
          due_date: "later",
          completed_at: null,
          due_changes: [],
        },
      ],
    },
  ],
];

test("every JSON RPC rejects malformed success bodies and accepts its backend response contract", async (t) => {
  let response;
  t.mock.method(globalThis, "fetch", async () =>
    response === undefined ? new Response(null, { status: 204 }) : Response.json(response)
  );
  const excluded = new Set([
    "downloadSupportFile", // Binary Blob response is covered separately.
    "uploadWorkspaceFile",
    "workspaceFileUrl",
    "attachmentDownloadUrl",
    "teamLogoUrl",
    "uatScreenshotUrl", // Builds a URL; no request.
    "uploadAttachment",
    "uploadCommentAttachment",
  ]);
  assert.deepEqual(
    new Set(cases.map(([name]) => name)),
    new Set(Object.keys(api).filter((name) => !excluded.has(name)))
  );
  for (const [name, args, valid] of cases) {
    response = { unexpected: true };
    await assert.rejects(
      () => api[name](...args),
      (error) => error.error === "invalid_response" && error.status === 502,
      name
    );
    response = valid;
    assert.deepEqual(await api[name](...args), valid, name);
  }
});

test("referenced project deletion accepts the archive response as successful void", async (t) => {
  t.mock.method(globalThis, "fetch", async () =>
    Response.json({ project: { ...project, archived: true, task_count: 1 } })
  );
  assert.equal(await api.deleteProject("p"), undefined);
});

test("missing task/session response cannot be accepted as a successful 204", async (t) => {
  t.mock.method(globalThis, "fetch", async () => new Response(null, { status: 204 }));
  await assert.rejects(api.getTask("t"), (error) => error.error === "invalid_response");
  await assert.rejects(
    api.login({ username: "kai", password: "example" }),
    (error) => error.error === "invalid_response"
  );
});

test("nested corruption and unsafe navigation targets never reach UI state", async (t) => {
  const invalid = [
    [() => api.getTask("t"), { ...task, subtasks: [{ ...subtask, done: "false" }] }],
    [() => api.getTask("t"), { ...task, status: "unknown" }],
    [() => api.getBilling(), { plan: "free", caps: { members: "unlimited" } }],
    [() => api.connectGitHub(), { url: "javascript:alert(1)" }],
    [() => api.completeSocial({}), { user, redirect: "//external.example" }],
    [() => api.completeSocial({}), { user, redirect: "/\\external.example" }],
    [() => api.signupProtection(), { required: true, site_key: null }],
  ];
  let body;
  t.mock.method(globalThis, "fetch", async () => Response.json(body));
  for (const [call, value] of invalid) {
    body = value;
    await assert.rejects(call, (error) => error.error === "invalid_response");
  }
  assert.deepEqual(asBoardTask(task), task);
  assert.equal(asBoardTask({ ...task, assignee: { id: "u" } }), null);
  assert.equal(asBoardTask({ ...task, subtasks: [{}] }), null);
});

test("account storage usage validates its scope and byte count while accepting older billing responses", async (t) => {
  const legacy = cases.find(([name]) => name === "getBilling")[2];
  let response = legacy;
  t.mock.method(globalThis, "fetch", async () => Response.json(response));
  assert.equal((await api.getBilling()).storage, undefined);
  response = { ...legacy, storage: { scope: "account", used_bytes: 0 } };
  assert.deepEqual((await api.getBilling()).storage, { scope: "account", used_bytes: 0 });
  for (const storage of [
    { scope: "workspace", used_bytes: 0 },
    { scope: "account", used_bytes: -1 },
    { scope: "account", used_bytes: "100" },
    { scope: "account" },
  ]) {
    response = { ...legacy, storage };
    await assert.rejects(api.getBilling(), (error) => error.error === "invalid_response");
  }
});

test("billing interval and purchase options are validated and optional", async (t) => {
  const legacy = cases.find(([name]) => name === "getBilling")[2];
  let response = legacy;
  t.mock.method(globalThis, "fetch", async () => Response.json(response));
  assert.equal((await api.getBilling()).purchase_options, undefined);
  const added = {
    billing_interval: "yearly",
    trial: "available",
    purchase_options: { starter: { monthly: true, yearly: false } },
  };
  response = { ...legacy, ...added };
  const billing = await api.getBilling();
  assert.equal(billing.billing_interval, "yearly");
  assert.equal(billing.trial, "available");
  assert.deepEqual(billing.purchase_options, added.purchase_options);
  response = { ...legacy, billing_interval: null };
  assert.equal((await api.getBilling()).billing_interval, null);
  for (const bad of [
    { billing_interval: "weekly" },
    { trial: "used" },
    { purchase_options: { starter: { monthly: "yes", yearly: false } } },
    { purchase_options: { starter: { monthly: true } } },
  ]) {
    response = { ...legacy, ...bad };
    await assert.rejects(api.getBilling(), (error) => error.error === "invalid_response");
  }
});

test("private ticket attachments use the unified binary transport and preserve failures", async (t) => {
  const blob = new Blob(["file"], { type: "application/octet-stream" });
  t.mock.method(globalThis, "fetch", async () => new Response(blob));
  const result = await api.downloadSupportFile("ticket", "private", "file");
  assert.equal(await result.text(), "file");
  t.mock.method(globalThis, "fetch", async () =>
    Response.json({ error: "support_access", message: "Expired" }, { status: 403 })
  );
  await assert.rejects(
    () => api.downloadSupportFile("ticket", "private", "file"),
    (error) => error.error === "support_access" && error.status === 403
  );
});
