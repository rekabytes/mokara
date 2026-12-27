// Every error code Mokara can answer with, and what people see for it.
//
// The backend always answers failures with `{ error: <code>, message }`, and the
// web app turns that code into words here. Server code can only use these codes,
// so a new error starts as one entry in this list.
//
//   action: "inline"   → show it where it happened (default)
//           "redirect" → bounce to /login (session is gone)
//           "retry"    → our fault; keep the data on screen, offer a retry
//   serverSays: true   → the server's message is specific and safe to show
//                        (Zod issues, "team_full" detail), so use it verbatim
import { bytesText } from "./format.ts";
import { DAYS, FILES } from "./limits.ts";

export type ErrorKind =
  "auth" | "permission" | "missing" | "input" | "conflict" | "server" | "network" | "unknown";

export type ErrorAction = "inline" | "redirect" | "retry";

export type ErrorRule = {
  kind: ErrorKind;
  action: ErrorAction;
  message: string;
  serverSays?: boolean;
};

const RULES = {
  uat_website_not_found: {
    kind: "missing",
    action: "inline",
    message: "This website no longer exists. Refresh the page.",
  },
  uat_website_exists: {
    kind: "conflict",
    action: "inline",
    message: "This website is already in the workspace.",
  },
  uat_flow_not_found: {
    kind: "missing",
    action: "inline",
    message: "This test flow no longer exists. Refresh the page.",
  },
  uat_run_not_found: {
    kind: "missing",
    action: "inline",
    message: "This run no longer exists. Refresh the page.",
  },
  uat_result_not_found: {
    kind: "missing",
    action: "inline",
    message: "The agent has not reported this step yet.",
  },
  uat_screenshot_not_found: {
    kind: "missing",
    action: "inline",
    message: "This screenshot is no longer available.",
  },
  uat_issue_not_needed: {
    kind: "input",
    action: "inline",
    message: "Only failed or blocked steps can be filed as issues.",
    serverSays: true,
  },
  uat_issue_exists: {
    kind: "conflict",
    action: "inline",
    message: "An issue is already being filed for this step. Refresh to see it.",
    serverSays: true,
  },
  uat_no_open_issue: {
    kind: "conflict",
    action: "inline",
    message: "This flow has no open issue in that repository. File a new issue instead.",
    serverSays: true,
  },
  uat_invalid_step: {
    kind: "input",
    action: "inline",
    message: "That step is not part of this run.",
    serverSays: true,
  },
  uat_request_conflict: {
    kind: "conflict",
    action: "inline",
    message: "This request was already used for something else.",
    serverSays: true,
  },
  uat_run_finished: {
    kind: "conflict",
    action: "inline",
    message: "This run has already finished.",
    serverSays: true,
  },
  uat_step_already_reported: {
    kind: "conflict",
    action: "inline",
    message: "This step was already reported.",
    serverSays: true,
  },
  uat_invalid_screenshot: {
    kind: "input",
    action: "inline",
    message: "Screenshots must be PNG, JPEG or WebP images.",
    serverSays: true,
  },
  uat_screenshot_too_large: {
    kind: "input",
    action: "inline",
    message: `Screenshots can be up to ${bytesText(FILES.screenshotBytes)}.`,
    serverSays: true,
  },
  kpi_goal_period_exists: {
    kind: "conflict",
    action: "inline",
    message: "The next reporting period already exists. Refresh to open it.",
    serverSays: true,
  },
  kpi_goal_invalid_input: {
    kind: "input",
    action: "inline",
    message: "Check the KPI values and dates.",
    serverSays: true,
  },
  kpi_goal_revision_conflict: {
    kind: "conflict",
    action: "inline",
    message: "This KPI changed. Refresh it before submitting.",
    serverSays: true,
  },
  kpi_goal_idempotency_conflict: {
    kind: "conflict",
    action: "inline",
    message:
      "This request was already used. Refresh and check the KPI before starting another update.",
    serverSays: true,
  },
  kpi_goal_retry: {
    kind: "conflict",
    action: "retry",
    message: "Retry the same KPI update.",
    serverSays: true,
  },

  agent_transaction_retry: {
    kind: "server",
    action: "retry",
    message: "The transaction was rolled back. Retry the same request.",
    serverSays: true,
  },
  agent_permission_denied: {
    kind: "permission",
    action: "inline",
    message: "You need permission for this agent operation.",
    serverSays: true,
  },
  agent_task_not_ready: {
    kind: "conflict",
    action: "inline",
    message: "Mark this task ready before an agent can claim it.",
    serverSays: true,
  },
  agent_revision_conflict: {
    kind: "conflict",
    action: "inline",
    message: "The task changed. Refresh its details before trying again.",
    serverSays: true,
  },
  agent_already_claimed: {
    kind: "conflict",
    action: "inline",
    message: "This task already has an execution. Review it before requeueing.",
    serverSays: true,
  },
  agent_lease_invalid: {
    kind: "missing",
    action: "inline",
    message: "Execution not found.",
    serverSays: true,
  },
  agent_lease_expired: {
    kind: "conflict",
    action: "inline",
    message: "The lease expired. Stop work and recover the task.",
    serverSays: true,
  },
  agent_claim_lost: {
    kind: "permission",
    action: "inline",
    message: "This connection no longer owns the execution.",
    serverSays: true,
  },
  agent_invalid_transition: {
    kind: "conflict",
    action: "inline",
    message: "This action is not available for the current execution state.",
    serverSays: true,
  },
  agent_idempotency_conflict: {
    kind: "conflict",
    action: "inline",
    message: "This request ID was already used with different input.",
    serverSays: true,
  },
  agent_cursor_invalid: {
    kind: "input",
    action: "inline",
    message: "Refresh the execution history.",
    serverSays: true,
  },
  agent_cursor_expired: {
    kind: "conflict",
    action: "inline",
    message: "The saved cursor expired. Start synchronization again.",
    serverSays: true,
  },
  agent_sync_unavailable: {
    kind: "server",
    action: "inline",
    message: "Agent sync is temporarily unavailable.",
    serverSays: true,
  },
  support_unavailable: {
    kind: "server",
    action: "retry",
    message: "Support is temporarily unavailable. Please try again later.",
    serverSays: true,
  },
  support_limit: {
    kind: "conflict",
    action: "inline",
    message: "The shared support allowance has been reached.",
    serverSays: true,
  },
  support_access: {
    kind: "permission",
    action: "inline",
    message: "This ticket link is invalid or expired. Contact the business for help.",
  },
  support_conflict: {
    kind: "conflict",
    action: "inline",
    message: "This request has changed. Refresh and try again.",
    serverSays: true,
  },
  file_owner_only: {
    kind: "permission",
    action: "inline",
    message: "Only the creator or workspace owner can manage this item.",
  },
  file_folder_contains_others: {
    kind: "permission",
    action: "inline",
    message: "This folder contains another member’s items. Ask the workspace owner to manage it.",
  },
  file_folder_unavailable: {
    kind: "conflict",
    action: "inline",
    message: "The destination folder is unavailable. Choose another folder.",
  },
  file_folder_cycle: {
    kind: "input",
    action: "inline",
    message: "A folder cannot be moved inside itself.",
  },
  file_folder_limit: {
    kind: "input",
    action: "inline",
    message: "The workspace folder count or nesting limit has been reached.",
  },
  file_upload_conflict: {
    kind: "conflict",
    action: "inline",
    message: "This upload identifier is already in use. Select the file again.",
  },
  file_upload_pending: {
    kind: "conflict",
    action: "retry",
    message: "This upload is still processing or being cleaned up. Retry shortly.",
  },
  file_upload_expired: {
    kind: "conflict",
    action: "retry",
    message: "The upload expired. Wait for cleanup, then retry.",
  },
  file_restore_expired: {
    kind: "conflict",
    action: "inline",
    message: `The ${DAYS.trash}-day recovery period has ended.`,
  },
  // --- session / credentials ---
  username_already_claimed: {
    kind: "conflict",
    action: "inline",
    message: "Your account already has a claimed username. Refresh Settings to see it.",
  },
  social_expired: {
    kind: "auth",
    action: "inline",
    message: "Sign-in expired. Please start again.",
  },
  social_cancelled: {
    kind: "auth",
    action: "inline",
    message: "Sign-in was cancelled. You can try again.",
  },
  social_failed: {
    kind: "auth",
    action: "inline",
    message: "We couldn't verify your account. Please try again with a verified email.",
  },
  social_unavailable: {
    kind: "server",
    action: "retry",
    message: "This sign-in method is temporarily unavailable. Please try again later.",
  },
  social_identity_in_use: {
    kind: "conflict",
    action: "inline",
    message: "This provider account is already connected. Sign in to its Mokara account instead.",
  },
  social_session_changed: {
    kind: "auth",
    action: "inline",
    message: "Your session changed. Sign in again, then connect accounts in Settings.",
  },
  social_busy: {
    kind: "conflict",
    action: "inline",
    message: "Registration is being processed. Please wait before trying again.",
  },
  password_login_disabled: {
    kind: "auth",
    action: "inline",
    message: "Use your connected Google or GitHub account to sign in.",
  },
  not_authenticated: {
    kind: "auth",
    action: "redirect",
    message: "Your session has expired — sign in again.",
  },
  invalid_credentials: { kind: "auth", action: "inline", message: "Wrong username or password." },
  auth_rate_limited: {
    kind: "auth",
    action: "inline",
    message: "Too many attempts. Please wait before trying again.",
    serverSays: true,
  },
  auth_protection_unavailable: {
    kind: "server",
    action: "retry",
    message: "Verification is temporarily unavailable. Please try again shortly.",
  },
  verification_failed: {
    kind: "input",
    action: "inline",
    message: "Verification expired or failed. Please complete it again.",
  },
  incorrect_password: {
    kind: "auth",
    action: "inline",
    message: "That's not your current password.",
  },

  // --- access ---
  site_access_required: {
    kind: "permission",
    action: "inline",
    message: "Reload the page and enter the site password.",
  },
  site_password_incorrect: {
    kind: "auth",
    action: "inline",
    message: "Wrong password. Please try again.",
  },
  origin_forbidden: {
    kind: "permission",
    action: "inline",
    message:
      "This request was blocked. Refresh Mokara and try again. If it continues, contact your administrator.",
  },
  forbidden: { kind: "permission", action: "inline", message: "You don't have access to this." },
  not_member: {
    kind: "permission",
    action: "inline",
    message: "You're not a member of this team.",
  },
  // PRD-06 container-scope rules (lib/container-scope.ts)
  team_scope_forbidden: {
    kind: "permission",
    action: "inline",
    message: "Team projects & KPIs unlock once this workspace becomes a team.",
  },
  owner_only: {
    kind: "permission",
    action: "inline",
    message: "Only the team leader can do that.",
  },

  // --- gone ---
  not_found: { kind: "missing", action: "inline", message: "That doesn't exist any more." },
  user_not_found: { kind: "missing", action: "inline", message: "No account with that username." },
  // PRD-06: bindings must stay inside one container (no cross-container links)
  kpi_not_found: {
    kind: "missing",
    action: "inline",
    message: "That KPI isn't in this container.",
  },
  // PRD-10
  assignee_not_member: {
    kind: "input",
    action: "inline",
    message: "Assignee must be a member of this container.",
  },

  // --- we asked for something wrong ---
  invalid_input: {
    kind: "input",
    action: "inline",
    serverSays: true,
    message: "Check the highlighted fields.",
  },
  invalid_status: {
    kind: "input",
    action: "inline",
    serverSays: true,
    message: "That status isn't allowed.",
  },
  unsupported_type: {
    kind: "input",
    action: "inline",
    serverSays: true,
    message: "That file type isn't supported.",
  },
  invalid_signature: {
    kind: "input",
    action: "inline",
    message: "The request signature is invalid.",
  },
  // PRD-06 KPI weights (per-task total must stay ≤ 100%)
  kpi_weight_exceeded: {
    kind: "input",
    action: "inline",
    message: "KPI weights must total 100% or less.",
  },
  // Owner rule (2026-09-05): binding is personal — you attach only KPIs you
  // created. Teammates' bindings on a task are frozen from your chip.
  kpi_not_owner: {
    kind: "permission",
    action: "inline",
    serverSays: true,
    message: "You can only bind your own KPIs.",
  },

  // --- state collision ---
  username_taken: { kind: "conflict", action: "inline", message: "That username is taken." },
  team_full: {
    kind: "conflict",
    action: "inline",
    // PRD-11: the number depends on the leader's plan, so only the server can
    // state it — show its sentence rather than a hardcoded "3 members".
    serverSays: true,
    message: "This team is full.",
  },
  workspace_limit: {
    kind: "conflict",
    action: "inline",
    // Same reason: the plan decides how many teams one account may lead.
    serverSays: true,
    message: "Your plan has no more team seats.",
  },

  // --- storage (PRD-11 Phase 1.3) ---
  quota_exceeded: {
    kind: "conflict",
    action: "inline",
    // The number is the plan's, so the server states it.
    serverSays: true,
    message: "The workspace owner’s account is out of storage.",
  },
  file_too_large: {
    kind: "input",
    action: "inline",
    serverSays: true,
    message: "That file is too large for this plan.",
  },
  attachments_disabled: {
    kind: "conflict",
    action: "inline",
    // True on any instance with no bucket configured — including a
    // self-hosted one that never intended to store files.
    serverSays: true,
    message: "This instance has no file storage configured.",
  },
  storage_unavailable: {
    kind: "server",
    action: "retry",
    message: "File storage could not be reached — try again.",
  },

  // --- billing (PRD-11 Phase 2) ---
  billing_not_configured: {
    kind: "conflict",
    action: "inline",
    // True on any self-hosted instance — including one that never intended
    // to take payments. The server says it; that IS the honest state.
    serverSays: true,
    message: "Billing is not enabled on this instance.",
  },
  already_subscribed: {
    kind: "conflict",
    action: "inline",
    serverSays: true,
    message: "You already have a paid plan.",
  },
  checkout_unavailable: {
    kind: "server",
    action: "retry",
    serverSays: true,
    message: "Checkout couldn’t be opened. Try again in a moment.",
  },
  plan_change_two_steps: {
    kind: "conflict",
    action: "inline",
    serverSays: true,
    message: "Change the plan first, then switch between monthly and yearly.",
  },
  plan_change_unavailable: {
    kind: "server",
    action: "retry",
    serverSays: true,
    message: "The billing page couldn’t be opened. Try again in a moment.",
  },
  plan_unavailable: {
    kind: "conflict",
    action: "inline",
    serverSays: true,
    message: "This plan isn’t available yet.",
  },
  no_subscription: {
    kind: "conflict",
    action: "inline",
    message: "No billing account yet — upgrade first.",
  },

  // --- GitHub App integration ---
  github_webhook_not_configured: {
    kind: "server",
    action: "inline",
    message: "GitHub incoming sync is not configured on this instance.",
  },
  invalid_github_signature: {
    kind: "permission",
    action: "inline",
    message: "The GitHub webhook signature is invalid.",
  },
  invalid_github_delivery: {
    kind: "input",
    action: "inline",
    message: "The GitHub webhook delivery ID is invalid.",
  },
  payload_too_large: {
    kind: "input",
    action: "inline",
    message: "The request exceeds the allowed size.",
  },
  invalid_json: { kind: "input", action: "inline", message: "The request body is not valid JSON." },
  github_not_configured: {
    kind: "conflict",
    action: "inline",
    message: "GitHub integration is not configured on this instance.",
  },
  github_state_expired: {
    kind: "conflict",
    action: "inline",
    message: "That GitHub connection attempt expired. Start again.",
  },
  github_access_denied: {
    kind: "permission",
    action: "inline",
    message: "GitHub access was denied or has been revoked.",
  },
  github_installation_unverified: {
    kind: "permission",
    action: "inline",
    message: "That GitHub installation could not be verified for your account.",
  },
  github_connection_required: {
    kind: "conflict",
    action: "inline",
    message: "Connect your GitHub account first.",
  },
  github_verification_pending: {
    kind: "server",
    action: "inline",
    message: "GitHub access is being verified. Try again shortly.",
  },
  github_credentials_unavailable: {
    kind: "server",
    action: "inline",
    message:
      "GitHub credentials could not be opened. Ask your administrator to check the encryption key.",
  },
  github_reauthorization_required: {
    kind: "conflict",
    action: "inline",
    message: "Reconnect GitHub to verify your repository access.",
  },
  github_repository_limit: {
    kind: "conflict",
    action: "inline",
    message:
      "That’s more active repositories than your plan includes. Switch one off to use another.",
  },
  github_repository_inactive: {
    kind: "conflict",
    action: "inline",
    message: "Activate this repository in GitHub settings to resume sync.",
  },
  github_workspace_access_revoked: {
    kind: "permission",
    action: "inline",
    message: "The connected user no longer belongs to this workspace. GitHub sync is paused.",
  },
  github_invalid_issue: {
    kind: "input",
    action: "inline",
    message: "Choose an issue, not a pull request.",
  },
  github_sync_conflict: {
    kind: "conflict",
    action: "inline",
    message: "The status changed while it was syncing. It will try again by itself.",
  },
  validation_error: {
    kind: "input",
    action: "inline",
    message: "Check the details and try again.",
    serverSays: true,
  },
  github_issue_not_linked: {
    kind: "conflict",
    action: "inline",
    message: "This task has no linked GitHub issue.",
  },
  github_issue_mismatch: {
    kind: "conflict",
    action: "inline",
    message: "The linked GitHub issue could not be verified.",
  },
  github_sync_failed: {
    kind: "server",
    action: "retry",
    message: "GitHub status sync failed. Your task is saved; sync will retry automatically.",
  },
  github_repository_forbidden: {
    kind: "permission",
    action: "inline",
    message: "That repository is not connected to your GitHub account.",
  },
  github_repository_unavailable: {
    kind: "conflict",
    action: "inline",
    message: "That repository is no longer available to Mokara.",
  },
  github_issue_already_linked: {
    kind: "conflict",
    action: "inline",
    message: "This task already has a GitHub issue.",
  },
  github_publish_in_progress: {
    kind: "conflict",
    action: "inline",
    message: "This GitHub issue is already being published.",
  },
  invalid_request: {
    kind: "input",
    action: "inline",
    message: "This connection request is invalid or expired. Start again from your agent.",
    serverSays: true,
  },
  access_denied: {
    kind: "permission",
    action: "inline",
    message: "Connection approval was denied.",
    serverSays: true,
  },
  temporarily_unavailable: {
    kind: "server",
    action: "retry",
    message: "Too many connection attempts. Try again later.",
  },
  server_error: {
    kind: "server",
    action: "retry",
    message: "Authorization is temporarily unavailable. Try again.",
  },
  mcp_device_expired: {
    kind: "input",
    action: "inline",
    message:
      "We couldn't find an open setup request for that code. Check the code, or run Mokara setup again from your agent.",
    serverSays: true,
  },
  mcp_scope_forbidden: {
    kind: "permission",
    action: "inline",
    message:
      "This agent connection does not have the required permission. Reconnect and approve the needed access.",
  },
  mcp_repository_forbidden: {
    kind: "permission",
    action: "inline",
    message:
      "Choose enabled GitHub repositories you can access. Reconnect GitHub if verification expired.",
  },
  mcp_rate_limited: {
    message: "Too many agent requests. Wait a moment and try again.",
    kind: "server",
    action: "retry",
  },
  mcp_workspace_forbidden: {
    message: "You can only connect workspaces you currently belong to.",
    kind: "permission",
    action: "inline",
  },
  github_rate_limited: {
    kind: "server",
    action: "retry",
    message: "GitHub's rate limit was reached. Try again later.",
  },
  github_unavailable: {
    kind: "server",
    action: "retry",
    message: "GitHub could not be reached. Try again.",
  },
  github_publish_failed: {
    kind: "server",
    action: "retry",
    message: "The GitHub issue could not be created. Try again.",
  },

  already_member: { kind: "conflict", action: "inline", message: "That user is already a member." },
  already_invited: {
    kind: "conflict",
    action: "inline",
    message: "There's already a pending invite for that user.",
  },
  cannot_invite_self: { kind: "conflict", action: "inline", message: "You can't invite yourself." },
  already_responded: {
    kind: "conflict",
    action: "inline",
    message: "You've already answered this invitation.",
  },
  invite_expired: { kind: "conflict", action: "inline", message: "This invitation has expired." },
  owner_must_transfer: {
    kind: "conflict",
    action: "inline",
    message: "Choose a new owner before you leave the team.",
  },
  kpi_in_use: {
    kind: "conflict",
    action: "inline",
    message: "Tasks are still weighted toward this KPI.",
  },

  // --- their fault, not yours ---
  internal_error: {
    kind: "server",
    action: "retry",
    message: "Something broke on our side. Try again.",
  },
  service_unavailable: {
    kind: "server",
    action: "retry",
    message: "The service is briefly unavailable — try again in a moment.",
  },
  lookup_failed: {
    kind: "server",
    action: "retry",
    message: "Couldn't load your account. Try again.",
  },
  api_misconfigured: {
    kind: "server",
    action: "retry",
    message: "The API is not configured. Contact the instance administrator.",
  },
  invalid_response: {
    kind: "server",
    action: "retry",
    message: "The server returned an invalid response. Try again.",
  },
  upload_failed: {
    kind: "server",
    action: "retry",
    message: "The upload failed. Try again.",
  },

  // --- client-only / transport errors ---
  network_error: {
    kind: "network",
    action: "retry",
    message: "Can't reach the server. Is the API running?",
  },

  // --- agents only: an agent reads the server's own message ---
  mcp_not_authenticated: {
    kind: "auth",
    action: "inline",
    message: "This agent’s access expired or was removed. Connect it again.",
  },
  mcp_origin_forbidden: {
    kind: "permission",
    action: "inline",
    message: "This address can’t connect agents to Mokara.",
  },
  mcp_result_too_large: {
    kind: "input",
    action: "inline",
    message: "That’s too much to send at once. Ask for less.",
  },
  mcp_pdf_timeout: {
    kind: "input",
    action: "inline",
    message: "This PDF took too long to read. Ask for fewer pages.",
  },
  mcp_file_too_large: {
    kind: "input",
    action: "inline",
    message: "This file is too large to send through an agent. Use the web app.",
  },
  mcp_request_conflict: {
    kind: "conflict",
    action: "inline",
    message: "This request was already used for something else.",
  },
  mcp_operation_pending: {
    kind: "conflict",
    action: "inline",
    message:
      "This is still running, or it isn’t clear whether it worked. Check before trying again.",
  },
  authorization_pending: {
    kind: "auth",
    action: "inline",
    message: "Waiting for approval in the browser.",
  },
  slow_down: {
    kind: "input",
    action: "inline",
    message: "Checking too often. Wait a little longer.",
  },
  expired_token: {
    kind: "auth",
    action: "inline",
    message: "This setup request has expired. Run Mokara setup again.",
  },
  page_out_of_range: {
    kind: "input",
    action: "inline",
    message: "This PDF has fewer pages.",
  },
  pdf_unreadable: {
    kind: "input",
    action: "inline",
    message: "This PDF couldn’t be read.",
  },
  mcp_pdf_unreadable: {
    kind: "input",
    action: "inline",
    message: "This PDF couldn’t be read.",
  },
  method_not_allowed: {
    kind: "input",
    action: "inline",
    message: "This address doesn’t accept that kind of request.",
  },
  operation_uncertain: {
    kind: "unknown",
    action: "inline",
    message: "It isn’t clear whether this worked. Check before trying again.",
  },

  // --- the admin console ---
  backend_unreachable: {
    kind: "server",
    action: "inline",
    message: "The backend did not answer.",
  },
  admin_unauthorized: {
    kind: "auth",
    action: "inline",
    message: "Sign in to the admin console again.",
  },

  // --- the public support form ---
  rate_limited: {
    kind: "input",
    action: "inline",
    message: "Too many requests. Please try again shortly.",
    serverSays: true,
  },
} satisfies Record<string, ErrorRule>;

export type ErrorCode = keyof typeof RULES;
/** What people read for a known error. */
export const errorText = (code: ErrorCode): string => RULES[code].message;

const isErrorCode = (value: string): value is ErrorCode => Object.hasOwn(RULES, value);
/** For a code read from an answer or the database, where it is only a string. */
export const asErrorCode = (value: string): ErrorCode =>
  isErrorCode(value) ? value : "internal_error";
/** Read with any string: an unknown code has no rule. */
export const ERROR_RULES: Readonly<Record<string, ErrorRule | undefined>> = RULES;
