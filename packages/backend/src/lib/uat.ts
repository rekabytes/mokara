import type { z } from "zod";
import { z as schema } from "zod";
import type { Prisma } from "@mokara/db/prisma/generated/client";
import { prisma } from "../db.ts";
import { githubConfigured } from "../env.ts";
import { log } from "./logger.ts";
import { getTeamRole } from "./team-membership.ts";
import { isUniqueViolation } from "./db-error.ts";
import { detectImageType } from "./file-types.ts";
import { storageReady, putObject, deleteObject, getObjectStream } from "./storage.ts";
import { storageUploadDenial, withStorageAccount } from "./quota.ts";
import { ensureGitHubAccess } from "./github-access.ts";
import { GITHUB_USER_VERIFICATION_TTL_MS } from "./github-repositories.ts";
import {
  GitHubError,
  commentOnGitHubIssue,
  createGitHubIssue,
  findIssueByMarker,
  getGitHubIssue,
  type GitHubCoordinates,
} from "./github.ts";
import type {
  uatFlowSchema,
  uatIssueSchema,
  uatStepStatusSchema,
  uatWebsiteSchema,
} from "./validation.ts";

type Tx = Prisma.TransactionClient;
type WebsiteInput = z.infer<typeof uatWebsiteSchema>;
type FlowInput = z.infer<typeof uatFlowSchema>;
type IssueInput = z.infer<typeof uatIssueSchema>;
type StepStatus = z.infer<typeof uatStepStatusSchema>;
type Status = 400 | 403 | 404 | 409 | 413 | 503;

export class UatError extends Error {
  constructor(
    public code: string,
    message: string,
    public status: Status = 400
  ) {
    super(message);
  }
}
function fail(code: string, message: string, status: Status = 400): never {
  throw new UatError(code, message, status);
}

/** The MCP connection reporting a run. Web users never start or report runs. */
export type UatAgent = { userId: string; connectionId: string };

export const UAT_SCREENSHOT_MAX_BYTES = 3 * 1024 * 1024;
/** Base64 length of the largest screenshot (4 characters per 3 bytes). */
export const UAT_SCREENSHOT_MAX_BASE64 = Math.ceil(UAT_SCREENSHOT_MAX_BYTES / 3) * 4;
const RUN_PAGE = 30;
const ISSUE_FILING_STALE_MS = 120_000;

// ---------------------------------------------------------------------------
// Shapes

const stepSnapshot = schema.array(
  schema.object({
    position: schema.number().int(),
    action: schema.string(),
    expected: schema.string(),
  })
);
type StepSnapshot = z.infer<typeof stepSnapshot>;

const fraction = schema.number().min(0).max(1);
/** Where the agent acted or saw the problem, as fractions of the screenshot. */
export const uatBoxSchema = schema.object({
  x: fraction,
  y: fraction,
  width: fraction,
  height: fraction,
});
export type UatBox = z.infer<typeof uatBoxSchema>;
export const UAT_LOG_MAX_LINES = 40;
export const UAT_LOG_LINE_MAX = 500;
const storedBox = uatBoxSchema.nullable().catch(null);
const storedLog = schema.array(schema.string()).catch([]);

const runInclude = {
  results: { select: { position: true, status: true } },
} satisfies Prisma.UatRunInclude;
type RunWithResults = Prisma.UatRunGetPayload<{ include: typeof runInclude }>;

const flowInclude = {
  website: { select: { id: true, name: true, baseUrl: true, environment: true, createdAt: true } },
  steps: { orderBy: { position: "asc" } },
  runs: { orderBy: { number: "desc" }, take: 1, include: runInclude },
} satisfies Prisma.UatFlowInclude;
type FlowRow = Prisma.UatFlowGetPayload<{ include: typeof flowInclude }>;

function flowKey(number: number) {
  return `UAT-${number}`;
}

function websiteResponse(row: {
  id: string;
  name: string;
  baseUrl: string;
  environment: string;
  createdAt: Date;
}) {
  return {
    id: row.id,
    name: row.name,
    base_url: row.baseUrl,
    environment: row.environment,
    created_at: row.createdAt.toISOString(),
  };
}

function runSummary(run: RunWithResults) {
  const steps = stepSnapshot.parse(run.steps);
  const counted = run.results.filter((result) => result.position >= run.fromStep);
  const count = (status: StepStatus) => counted.filter((result) => result.status === status).length;
  const failedStep =
    run.results
      .filter((result) => result.status === "failed" || result.status === "blocked")
      .sort((a, b) => a.position - b.position)[0]?.position ?? null;
  return {
    id: run.id,
    number: run.number,
    status: run.status,
    from_step: run.fromStep,
    agent: run.agent,
    started_at: run.startedAt.toISOString(),
    finished_at: run.finishedAt?.toISOString() ?? null,
    total: steps.filter((step) => step.position >= run.fromStep).length,
    passed: count("passed"),
    failed: count("failed"),
    blocked: count("blocked"),
    skipped: count("skipped"),
    failed_step: failedStep,
  };
}

function flowResponse(row: FlowRow) {
  const latest = row.runs[0];
  return {
    id: row.id,
    number: row.number,
    key: flowKey(row.number),
    name: row.name,
    website_id: row.websiteId,
    start_path: row.startPath,
    start_url: row.website.baseUrl + row.startPath,
    step_count: row.steps.length,
    github_repository_id: row.githubRepositoryId,
    auto_file_issues: row.autoFileIssues,
    open_issue:
      row.openIssueNumber && row.openIssueUrl
        ? { number: row.openIssueNumber, url: row.openIssueUrl }
        : null,
    latest_run: latest ? runSummary(latest) : null,
    updated_at: row.updatedAt.toISOString(),
  };
}

function stepsResponse(steps: { position: number; action: string; expected: string }[]) {
  return steps.map((step) => ({
    position: step.position,
    action: step.action,
    expected: step.expected,
  }));
}

// ---------------------------------------------------------------------------
// Access

async function requireMember(userId: string, teamId: string) {
  const role = await getTeamRole(userId, teamId);
  if (!role) fail("forbidden", "You are not a member of this workspace.", 403);
  return role;
}

async function findFlow(teamId: string, flowId: string) {
  const flow = await prisma.uatFlow.findFirst({
    where: { id: flowId, teamId },
    include: flowInclude,
  });
  return flow ?? fail("uat_flow_not_found", "This test flow no longer exists.", 404);
}

/** Saving a repository on a flow requires the saver to have it active right now. */
async function requireActiveRepository(userId: string, repositoryId: string) {
  const repository = await prisma.gitHubRepository.findFirst({
    where: {
      id: repositoryId,
      active: true,
      installation: {
        status: "active",
        connections: { some: { connection: { userId, status: "active" } } },
      },
      connections: { some: { enabled: true, connection: { userId, status: "active" } } },
    },
    include: { installation: true },
  });
  return (
    repository ??
    fail(
      "github_repository_forbidden",
      "This repository is not active in your GitHub settings.",
      403
    )
  );
}

// ---------------------------------------------------------------------------
// Web: overview, websites, flows

export async function uatOverview(userId: string, teamId: string) {
  await requireMember(userId, teamId);
  const [websites, flows, checks] = await Promise.all([
    prisma.uatWebsite.findMany({ where: { teamId }, orderBy: { createdAt: "asc" } }),
    prisma.uatFlow.findMany({
      where: { teamId },
      include: flowInclude,
      orderBy: { number: "asc" },
    }),
    prisma.uatAgentCheck.findMany({ where: { teamId }, orderBy: { checkedAt: "desc" }, take: 10 }),
  ]);
  // Only the viewer's own connections are named; others appear as "another member".
  const connections = await prisma.mcpConnection.findMany({
    where: { id: { in: checks.map((check) => check.connectionId) }, userId },
    select: { id: true, name: true },
  });
  const names = new Map(connections.map((row) => [row.id, row.name]));
  return {
    websites: websites.map(websiteResponse),
    flows: flows.map(flowResponse),
    agent_checks: checks.map((check) => ({
      connection_id: check.connectionId,
      connection_name: names.get(check.connectionId) ?? null,
      mine: names.has(check.connectionId),
      agent: check.agent,
      browser_tool: check.browserTool,
      ready: check.ready,
      detail: check.detail,
      checked_at: check.checkedAt.toISOString(),
    })),
  };
}

export async function createUatWebsite(userId: string, teamId: string, input: WebsiteInput) {
  await requireMember(userId, teamId);
  try {
    const row = await prisma.uatWebsite.create({
      data: {
        teamId,
        creatorId: userId,
        name: input.name,
        baseUrl: input.base_url,
        environment: input.environment,
      },
    });
    return { website: websiteResponse(row) };
  } catch (error) {
    if (isUniqueViolation(error, "uat_websites_team_id_base_url_key"))
      fail("uat_website_exists", "This website is already in the workspace.", 409);
    throw error;
  }
}

export async function updateUatWebsite(
  userId: string,
  teamId: string,
  websiteId: string,
  input: WebsiteInput
) {
  await requireMember(userId, teamId);
  try {
    const updated = await prisma.uatWebsite.updateMany({
      where: { id: websiteId, teamId },
      data: { name: input.name, baseUrl: input.base_url, environment: input.environment },
    });
    if (!updated.count) fail("uat_website_not_found", "This website no longer exists.", 404);
  } catch (error) {
    if (isUniqueViolation(error, "uat_websites_team_id_base_url_key"))
      fail("uat_website_exists", "This website is already in the workspace.", 409);
    throw error;
  }
  const row = await prisma.uatWebsite.findUniqueOrThrow({ where: { id: websiteId } });
  return { website: websiteResponse(row) };
}

/** Moves stored screenshots into the durable deletion queue, then removes the rows. */
async function deleteWithScreenshots(
  teamId: string,
  where: Prisma.UatStepResultWhereInput,
  remove: (client: Tx) => Promise<unknown>
) {
  const result = await withStorageAccount(teamId, async (client, account) => {
    const shots = await client.uatStepResult.findMany({
      where: { ...where, teamId, screenshotKey: { not: null } },
      select: { screenshotKey: true, screenshotBytes: true },
    });
    const queued = shots.flatMap((shot) =>
      shot.screenshotKey && shot.screenshotBytes
        ? [
            {
              ownerId: account.ownerId,
              teamId,
              storageKey: shot.screenshotKey,
              sizeBytes: shot.screenshotBytes,
            },
          ]
        : []
    );
    if (queued.length)
      await client.fileObjectDeletion.createMany({ data: queued, skipDuplicates: true });
    await remove(client);
    return { completed: true };
  });
  if ("error" in result) fail(result.error, result.message, result.status);
}

async function requireOwnerOrCreator(
  userId: string,
  teamId: string,
  creatorId: string | null,
  what: string
) {
  const role = await requireMember(userId, teamId);
  if (role !== "owner" && creatorId !== userId)
    fail(
      "forbidden",
      `Only the workspace owner or the person who added this ${what} can delete it.`,
      403
    );
}

export async function deleteUatWebsite(userId: string, teamId: string, websiteId: string) {
  const website = await prisma.uatWebsite.findFirst({ where: { id: websiteId, teamId } });
  if (!website) return fail("uat_website_not_found", "This website no longer exists.", 404);
  await requireOwnerOrCreator(userId, teamId, website.creatorId, "website");
  await deleteWithScreenshots(teamId, { run: { flow: { websiteId } } }, (client) =>
    client.uatWebsite.deleteMany({ where: { id: websiteId, teamId } })
  );
  return { completed: true };
}

async function writeSteps(client: Tx, flowId: string, steps: FlowInput["steps"]) {
  await client.uatFlowStep.deleteMany({ where: { flowId } });
  await client.uatFlowStep.createMany({
    data: steps.map((step, index) => ({
      flowId,
      position: index + 1,
      action: step.action,
      expected: step.expected,
    })),
  });
}

async function checkFlowInput(
  userId: string,
  teamId: string,
  input: FlowInput,
  keepRepo?: string | null
) {
  const website = await prisma.uatWebsite.findFirst({ where: { id: input.website_id, teamId } });
  if (!website) fail("uat_website_not_found", "Choose a website from this workspace.", 404);
  // Re-saving a flow keeps a repository another member chose; changing it needs access.
  if (input.github_repository_id && input.github_repository_id !== keepRepo)
    await requireActiveRepository(userId, input.github_repository_id);
}

export async function createUatFlow(userId: string, teamId: string, input: FlowInput) {
  await requireMember(userId, teamId);
  await checkFlowInput(userId, teamId, input);
  const id = await prisma.$transaction(async (client) => {
    // Serialize numbering per workspace so UAT-n stays unique and readable.
    await client.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${"uat:" + teamId}))`;
    const last = await client.uatFlow.aggregate({ where: { teamId }, _max: { number: true } });
    const flow = await client.uatFlow.create({
      data: {
        teamId,
        websiteId: input.website_id,
        creatorId: userId,
        number: (last._max.number ?? 0) + 1,
        name: input.name,
        startPath: input.start_path,
        githubRepositoryId: input.github_repository_id,
        autoFileIssues: input.auto_file_issues,
      },
    });
    await writeSteps(client, flow.id, input.steps);
    return flow.id;
  });
  return uatFlow(userId, teamId, id);
}

export async function updateUatFlow(
  userId: string,
  teamId: string,
  flowId: string,
  input: FlowInput
) {
  await requireMember(userId, teamId);
  const current = await findFlow(teamId, flowId);
  await checkFlowInput(userId, teamId, input, current.githubRepositoryId);
  await prisma.$transaction(async (client) => {
    await client.uatFlow.update({
      where: { id: flowId },
      data: {
        websiteId: input.website_id,
        name: input.name,
        startPath: input.start_path,
        githubRepositoryId: input.github_repository_id,
        autoFileIssues: input.auto_file_issues,
        // A different repository cannot receive comments on the old one's issue.
        ...(input.github_repository_id !== current.githubRepositoryId
          ? { openIssueNumber: null, openIssueUrl: null }
          : {}),
      },
    });
    await writeSteps(client, flowId, input.steps);
  });
  return uatFlow(userId, teamId, flowId);
}

export async function deleteUatFlow(userId: string, teamId: string, flowId: string) {
  const flow = await findFlow(teamId, flowId);
  await requireOwnerOrCreator(userId, teamId, flow.creatorId, "flow");
  await deleteWithScreenshots(teamId, { run: { flowId } }, (client) =>
    client.uatFlow.deleteMany({ where: { id: flowId, teamId } })
  );
  return { completed: true };
}

export async function uatFlow(userId: string, teamId: string, flowId: string) {
  await requireMember(userId, teamId);
  const flow = await findFlow(teamId, flowId);
  const runs = await prisma.uatRun.findMany({
    where: { flowId },
    include: runInclude,
    orderBy: { number: "desc" },
    take: RUN_PAGE,
  });
  return {
    flow: {
      ...flowResponse(flow),
      website: websiteResponse(flow.website),
      steps: stepsResponse(flow.steps),
      runs: runs.map(runSummary),
    },
  };
}

// ---------------------------------------------------------------------------
// Web: runs, screenshots and issues

async function findRun(teamId: string, runId: string) {
  const run = await prisma.uatRun.findFirst({
    where: { id: runId, teamId },
    include: { results: { orderBy: { position: "asc" } }, flow: { include: { website: true } } },
  });
  return run ?? fail("uat_run_not_found", "This run no longer exists.", 404);
}

export async function uatRun(userId: string, teamId: string, runId: string) {
  await requireMember(userId, teamId);
  const run = await findRun(teamId, runId);
  return {
    run: {
      ...runSummary(run),
      flow_id: run.flowId,
      start_url: run.startUrl,
      summary: run.summary,
      steps: stepSnapshot.parse(run.steps),
      results: run.results.map((result) => ({
        position: result.position,
        status: result.status,
        note: result.note,
        observed_url: result.observedUrl,
        has_screenshot: Boolean(result.screenshotKey),
        box: storedBox.parse(result.box),
        log: storedLog.parse(result.log),
        issue: result.issueStatus
          ? {
              status: result.issueStatus,
              number: result.issueNumber,
              url: result.issueUrl,
              error: result.issueError,
            }
          : null,
        created_at: result.createdAt.toISOString(),
      })),
    },
  };
}

export async function uatScreenshot(
  userId: string,
  teamId: string,
  runId: string,
  position: number,
  signal?: AbortSignal
) {
  await requireMember(userId, teamId);
  const result = await prisma.uatStepResult.findFirst({
    where: { runId, teamId, position },
    select: { screenshotKey: true, screenshotType: true, screenshotBytes: true },
  });
  if (!result?.screenshotKey || !result.screenshotType || !result.screenshotBytes)
    return fail("uat_screenshot_not_found", "This step has no screenshot.", 404);
  if (!storageReady()) return fail("storage_unavailable", "File storage is not configured.", 503);
  const object = await getObjectStream(result.screenshotKey, undefined, signal);
  return { body: object.body, contentType: result.screenshotType, size: result.screenshotBytes };
}

async function repositoryCoordinates(
  userId: string,
  repositoryId: string
): Promise<GitHubCoordinates> {
  if (!githubConfigured)
    fail("github_not_configured", "GitHub integration is not configured.", 409);
  try {
    await ensureGitHubAccess(userId);
  } catch (error) {
    if (error instanceof GitHubError)
      fail(error.code, error.message, error.status === 409 ? 409 : 503);
    throw error;
  }
  const repository = await requireActiveRepository(userId, repositoryId);
  const connection = await prisma.gitHubAccountConnection.findUnique({ where: { userId } });
  if (!connection) fail("github_connection_required", "Connect GitHub first.", 409);
  if (connection && Date.now() - connection.verifiedAt.getTime() > GITHUB_USER_VERIFICATION_TTL_MS)
    fail(
      "github_reauthorization_required",
      "Reconnect GitHub to verify your repository access.",
      409
    );
  return {
    installationId: repository.installation.githubInstallationId,
    repositoryId: repository.githubRepositoryId,
    owner: repository.ownerLogin,
    name: repository.name,
  };
}

type RunForIssue = Awaited<ReturnType<typeof findRun>>;

const FENCE = "`".repeat(3);

function logBlock(log: string[]) {
  if (!log.length) return [];
  // Keep the fence intact even if a log line contains backticks.
  const lines = log.slice(0, 20).map((line) => line.replaceAll(FENCE, "'''"));
  return ["", "Console and network log:", FENCE, ...lines, FENCE];
}

function issueText(run: RunForIssue, position: number) {
  const step = stepSnapshot.parse(run.steps).find((item) => item.position === position);
  const result = run.results.find((item) => item.position === position);
  const marker = `<!-- mokara-uat:${run.id}:${position} -->`;
  const lines = [
    `**${flowKey(run.flow.number)} · ${run.flow.name}** ${result?.status ?? "failed"} at step ${position} in run #${run.number}.`,
    "",
    `- Website: ${run.flow.website.name} (${run.startUrl})`,
    `- Step ${position}: ${step?.action ?? "Unknown step"}`,
    ...(step?.expected ? [`- Expected: ${step.expected}`] : []),
    ...(result?.note ? [`- Observed: ${result.note}`] : []),
    ...(result?.observedUrl ? [`- Page: ${result.observedUrl}`] : []),
    `- Reported by: ${run.agent}`,
    ...logBlock(result ? storedLog.parse(result.log) : []),
    "",
    "_Filed from Mokara website UAT._",
    marker,
  ];
  return {
    title: `${flowKey(run.flow.number)} failed: ${run.flow.name} (step ${position})`,
    body: lines.join("\n"),
    marker,
  };
}

/**
 * Files a GitHub issue for a failed or blocked step, or comments on the flow's
 * open issue. Claims the step first so double clicks and concurrent agents
 * cannot file twice.
 */
async function fileIssue(
  userId: string,
  teamId: string,
  runId: string,
  position: number,
  input: IssueInput
) {
  const run = await findRun(teamId, runId);
  const result = run.results.find((item) => item.position === position);
  if (!result) return fail("uat_result_not_found", "This step has no result yet.", 404);
  if (result.status !== "failed" && result.status !== "blocked")
    fail("uat_issue_not_needed", "Only failed or blocked steps can be filed.", 400);
  const coordinates = await repositoryCoordinates(userId, input.repository_id);
  const claimed = await prisma.uatStepResult.updateMany({
    where: {
      id: result.id,
      OR: [
        { issueStatus: null },
        { issueStatus: "failed" },
        {
          issueStatus: "filing",
          createdAt: { lt: new Date(Date.now() - ISSUE_FILING_STALE_MS) },
        },
      ],
    },
    data: { issueStatus: "filing", issueError: null },
  });
  if (!claimed.count) fail("uat_issue_exists", "An issue is already filed for this step.", 409);
  const text = issueText(run, position);
  try {
    const sameRepository = run.flow.githubRepositoryId === input.repository_id;
    if (input.mode === "comment") {
      if (!sameRepository || !run.flow.openIssueNumber || !run.flow.openIssueUrl)
        fail("uat_no_open_issue", "This flow has no open issue in that repository.", 409);
      const open = await getGitHubIssue(coordinates, run.flow.openIssueNumber ?? 0);
      if (open.state !== "open")
        fail("uat_no_open_issue", "The flow's issue is closed. File a new issue instead.", 409);
      await commentOnGitHubIssue(coordinates, open.number, text.body);
      await prisma.uatStepResult.update({
        where: { id: result.id },
        data: { issueStatus: "commented", issueNumber: open.number, issueUrl: open.htmlUrl },
      });
      return {
        issue: { status: "commented", number: open.number, url: open.htmlUrl, error: null },
      };
    }
    const issue =
      (await findIssueByMarker(
        coordinates.installationId,
        coordinates.owner,
        coordinates.name,
        text.marker
      )) ??
      (await createGitHubIssue(
        coordinates.installationId,
        coordinates.owner,
        coordinates.name,
        text.title,
        text.body
      ));
    await prisma.$transaction([
      prisma.uatStepResult.update({
        where: { id: result.id },
        data: { issueStatus: "filed", issueNumber: issue.number, issueUrl: issue.htmlUrl },
      }),
      prisma.uatFlow.update({
        where: { id: run.flowId },
        data: {
          githubRepositoryId: input.repository_id,
          openIssueNumber: issue.number,
          openIssueUrl: issue.htmlUrl,
        },
      }),
    ]);
    return { issue: { status: "filed", number: issue.number, url: issue.htmlUrl, error: null } };
  } catch (error) {
    const code =
      error instanceof UatError || error instanceof GitHubError
        ? error.code
        : "github_publish_failed";
    await prisma.uatStepResult.update({
      where: { id: result.id },
      data: { issueStatus: "failed", issueError: code },
    });
    if (error instanceof UatError) throw error;
    log.warn(`UAT issue filing failed for run ${run.id}: ${code}`);
    return fail(code, "The GitHub issue could not be filed. Try again.", 503);
  }
}

export async function fileUatIssue(
  userId: string,
  teamId: string,
  runId: string,
  position: number,
  input: IssueInput
) {
  await requireMember(userId, teamId);
  return fileIssue(userId, teamId, runId, position, input);
}

// ---------------------------------------------------------------------------
// Agent (MCP): read flows, start runs, report steps, finish runs, browser check

export async function agentFlows(userId: string, teamId: string) {
  const overview = await uatOverview(userId, teamId);
  return { websites: overview.websites, flows: overview.flows };
}

/** Accepts the flow UUID or its readable key, such as UAT-4. */
export async function agentFlow(userId: string, teamId: string, ref: string) {
  await requireMember(userId, teamId);
  const match = /^UAT-(\d{1,9})$/i.exec(ref.trim());
  const flow = match?.[1]
    ? await prisma.uatFlow.findFirst({ where: { teamId, number: Number(match[1]) } })
    : schema.uuid().safeParse(ref).success
      ? await prisma.uatFlow.findFirst({ where: { teamId, id: ref } })
      : null;
  if (!flow) return fail("uat_flow_not_found", "No flow with that key in this workspace.", 404);
  return uatFlow(userId, teamId, flow.id);
}

export async function startUatRun(
  agent: UatAgent,
  teamId: string,
  input: { flow_id: string; from_step: number; agent: string; request_id: string }
) {
  await requireMember(agent.userId, teamId);
  const existing = await prisma.uatRun.findUnique({ where: { requestId: input.request_id } });
  if (existing) {
    if (
      existing.teamId !== teamId ||
      existing.flowId !== input.flow_id ||
      existing.userId !== agent.userId
    )
      fail("uat_request_conflict", "This request_id was already used for another run.", 409);
    return runStarted(teamId, existing.id);
  }
  const flow = await findFlow(teamId, input.flow_id);
  if (input.from_step > flow.steps.length)
    fail("uat_invalid_step", `This flow has ${flow.steps.length} steps.`, 400);
  try {
    const runId = await prisma.$transaction(async (client) => {
      await client.$queryRaw`SELECT id FROM uat_flows WHERE id = ${flow.id}::uuid FOR UPDATE`;
      const last = await client.uatRun.aggregate({
        where: { flowId: flow.id },
        _max: { number: true },
      });
      const number = (last._max.number ?? 0) + 1;
      // A run that never finished cannot stay "running" next to a newer one.
      await client.uatRun.updateMany({
        where: { flowId: flow.id, status: "running" },
        data: {
          status: "blocked",
          finishedAt: new Date(),
          summary: `Stopped reporting before run #${number} started.`,
        },
      });
      const run = await client.uatRun.create({
        data: {
          teamId,
          flowId: flow.id,
          number,
          fromStep: input.from_step,
          agent: input.agent,
          userId: agent.userId,
          connectionId: agent.connectionId,
          startUrl: flow.website.baseUrl + flow.startPath,
          steps: stepsResponse(flow.steps),
          requestId: input.request_id,
        },
      });
      return run.id;
    });
    return runStarted(teamId, runId);
  } catch (error) {
    if (isUniqueViolation(error, "uat_runs_request_id_key"))
      fail(
        "uat_request_conflict",
        "This request_id was already used. Read the flow's runs before retrying.",
        409
      );
    throw error;
  }
}

async function runStarted(teamId: string, runId: string) {
  const run = await findRun(teamId, runId);
  return {
    run_id: run.id,
    number: run.number,
    status: run.status,
    from_step: run.fromStep,
    start_url: run.startUrl,
    steps: stepSnapshot.parse(run.steps),
    reported_steps: run.results.map((result) => result.position),
  };
}

function decodeScreenshot(data: string) {
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(data) || data.length % 4 !== 0)
    fail("uat_invalid_screenshot", "Send the screenshot as base64 image data.", 400);
  const bytes = new Uint8Array(Buffer.from(data, "base64"));
  if (bytes.byteLength > UAT_SCREENSHOT_MAX_BYTES)
    fail(
      "uat_screenshot_too_large",
      "Screenshots can be up to 3 MiB. Capture the viewport, not the full page, and use JPEG or WebP if a PNG is too large.",
      413
    );
  const type = detectImageType(bytes);
  if (type !== "image/png" && type !== "image/jpeg" && type !== "image/webp")
    return fail("uat_invalid_screenshot", "Screenshots must be PNG, JPEG or WebP.", 400);
  return { bytes, type };
}

export async function reportUatStep(
  agent: UatAgent,
  teamId: string,
  input: {
    run_id: string;
    position: number;
    status: StepStatus;
    note: string;
    observed_url?: string | undefined;
    screenshot?: string | undefined;
    box?: UatBox | undefined;
    log?: string[] | undefined;
    request_id: string;
  }
) {
  await requireMember(agent.userId, teamId);
  const run = await findRun(teamId, input.run_id);
  const repeat = run.results.find((result) => result.requestId === input.request_id);
  if (repeat) {
    if (repeat.position !== input.position || repeat.status !== input.status)
      fail("uat_request_conflict", "This request_id was already used for another step.", 409);
    return stepReported(run.id, repeat.id);
  }
  if (run.userId !== agent.userId)
    fail("forbidden", "Only the connection that started this run can report it.", 403);
  if (run.status !== "running")
    fail("uat_run_finished", "This run is finished. Start a new run to report again.", 409);
  const steps = stepSnapshot.parse(run.steps);
  if (input.position < run.fromStep || !steps.some((step) => step.position === input.position))
    fail("uat_invalid_step", `Report steps ${run.fromStep} to ${steps.length} for this run.`, 400);
  if (run.results.some((result) => result.position === input.position))
    fail("uat_step_already_reported", "This step already has a result in this run.", 409);

  const id = crypto.randomUUID();
  const decoded = input.screenshot ? decodeScreenshot(input.screenshot) : null;
  // Without file storage the step result still counts. The image is dropped
  // and the response says screenshot_saved: false.
  const shot = decoded && storageReady() ? decoded : null;
  const key = shot ? `teams/${teamId}/uat/${run.id}/${id}` : null;
  if (shot && key) {
    try {
      await putObject({ key, body: shot.bytes, contentType: shot.type });
    } catch {
      fail(
        "storage_unavailable",
        "File storage could not be reached. Retry with the same request_id.",
        503
      );
    }
  }
  try {
    const saved = await withStorageAccount(teamId, async (client, account) => {
      if (shot) {
        const denial = await storageUploadDenial(account, shot.bytes.byteLength, 0, client);
        if (denial) return denial;
      }
      await client.uatStepResult.create({
        data: {
          id,
          runId: run.id,
          teamId,
          position: input.position,
          status: input.status,
          note: input.note,
          observedUrl: input.observed_url ?? null,
          screenshotKey: key,
          screenshotType: shot?.type ?? null,
          screenshotBytes: shot?.bytes.byteLength ?? null,
          ...(input.box ? { box: input.box } : {}),
          log: input.log ?? [],
          requestId: input.request_id,
        },
      });
      return { completed: true as const };
    });
    if ("error" in saved) {
      if (key) await deleteObject(key);
      return fail(saved.error, saved.message, saved.status);
    }
  } catch (error) {
    if (key) await deleteObject(key);
    if (isUniqueViolation(error, "uat_step_results_run_id_position_key"))
      fail("uat_step_already_reported", "This step already has a result in this run.", 409);
    throw error;
  }

  // Auto-filing is the flow's own opt-in setting, chosen in the web app. A
  // GitHub problem is recorded on the step and never fails the report.
  if (
    (input.status === "failed" || input.status === "blocked") &&
    run.flow.autoFileIssues &&
    run.flow.githubRepositoryId
  ) {
    const repositoryId = run.flow.githubRepositoryId;
    const mode = run.flow.openIssueNumber ? "comment" : "new";
    try {
      await fileIssue(agent.userId, teamId, run.id, input.position, {
        repository_id: repositoryId,
        mode,
      });
    } catch (error) {
      if (mode === "comment" && error instanceof UatError && error.code === "uat_no_open_issue") {
        await fileIssue(agent.userId, teamId, run.id, input.position, {
          repository_id: repositoryId,
          mode: "new",
        }).catch(() => undefined);
      } else if (error instanceof UatError) {
        await prisma.uatStepResult.update({
          where: { id },
          data: { issueStatus: "failed", issueError: error.code },
        });
      }
    }
  }
  return stepReported(run.id, id);
}

async function stepReported(runId: string, resultId: string) {
  const result = await prisma.uatStepResult.findUniqueOrThrow({ where: { id: resultId } });
  return {
    run_id: runId,
    position: result.position,
    status: result.status,
    screenshot_saved: Boolean(result.screenshotKey),
    issue: result.issueStatus
      ? {
          status: result.issueStatus,
          number: result.issueNumber,
          url: result.issueUrl,
          error: result.issueError,
        }
      : null,
  };
}

export async function finishUatRun(
  agent: UatAgent,
  teamId: string,
  input: { run_id: string; summary: string }
) {
  await requireMember(agent.userId, teamId);
  const run = await findRun(teamId, input.run_id);
  if (run.userId !== agent.userId)
    fail("forbidden", "Only the connection that started this run can finish it.", 403);
  if (run.status === "running") {
    const steps = stepSnapshot.parse(run.steps).filter((step) => step.position >= run.fromStep);
    const statuses = run.results.map((result) => result.status);
    const status = statuses.includes("failed")
      ? "failed"
      : statuses.includes("blocked") || run.results.length < steps.length
        ? "blocked"
        : "passed";
    await prisma.uatRun.updateMany({
      where: { id: run.id, status: "running" },
      data: { status, summary: input.summary, finishedAt: new Date() },
    });
    // A flow that passes again has nothing left for its open issue to track.
    if (status === "passed")
      await prisma.uatFlow.update({
        where: { id: run.flowId },
        data: { openIssueNumber: null, openIssueUrl: null },
      });
  }
  const finished = await prisma.uatRun.findUniqueOrThrow({
    where: { id: run.id },
    include: runInclude,
  });
  return { run: runSummary(finished), summary: finished.summary };
}

export async function reportUatBrowserCheck(
  agent: UatAgent,
  teamId: string,
  input: { agent: string; browser_tool: string; ready: boolean; detail: string }
) {
  await requireMember(agent.userId, teamId);
  const data = {
    agent: input.agent,
    browserTool: input.browser_tool,
    ready: input.ready,
    detail: input.detail,
    checkedAt: new Date(),
  };
  const row = await prisma.uatAgentCheck.upsert({
    where: { teamId_connectionId: { teamId, connectionId: agent.connectionId } },
    create: { teamId, connectionId: agent.connectionId, ...data },
    update: data,
  });
  return { ready: row.ready, checked_at: row.checkedAt.toISOString() };
}
