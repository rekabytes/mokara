import { z } from "zod";

// Website UAT. Mokara stores flows and shows results; the agent runs each flow
// in its own browser through the mokara-uat skill. Nothing here starts a run.

export const UAT_ENVIRONMENTS = ["production", "staging", "preview", "local"] as const;
export type UatEnvironment = (typeof UAT_ENVIRONMENTS)[number];

const environment = z.enum(UAT_ENVIRONMENTS);
const runStatus = z.enum(["running", "passed", "failed", "blocked"]);
const stepStatus = z.enum(["passed", "failed", "blocked", "skipped"]);
const issueStatus = z.enum(["filing", "filed", "commented", "failed"]);
const position = z.number().int().min(1);
const tally = z.number().int().min(0);

export const uatWebsiteSchema = z.object({
  id: z.string(),
  name: z.string(),
  base_url: z.string(),
  environment,
  created_at: z.string(),
});

export const uatRunSummarySchema = z.object({
  id: z.string(),
  number: z.number().int(),
  status: runStatus,
  from_step: position,
  agent: z.string(),
  started_at: z.string(),
  finished_at: z.string().nullable(),
  total: tally,
  passed: tally,
  failed: tally,
  blocked: tally,
  skipped: tally,
  failed_step: position.nullable(),
});

export const uatFlowSummarySchema = z.object({
  id: z.string(),
  number: z.number().int(),
  key: z.string(),
  name: z.string(),
  website_id: z.string(),
  start_path: z.string(),
  start_url: z.string(),
  step_count: tally,
  github_repository_id: z.string().nullable(),
  auto_file_issues: z.boolean(),
  open_issue: z.object({ number: z.number().int(), url: z.string() }).nullable(),
  latest_run: uatRunSummarySchema.nullable(),
  updated_at: z.string(),
});

const uatStepSchema = z.object({ position, action: z.string(), expected: z.string() });

export const uatAgentCheckSchema = z.object({
  connection_id: z.string(),
  connection_name: z.string().nullable(),
  mine: z.boolean(),
  agent: z.string(),
  browser_tool: z.string(),
  ready: z.boolean(),
  detail: z.string(),
  checked_at: z.string(),
});

export const uatOverviewSchema = z.object({
  websites: z.array(uatWebsiteSchema),
  flows: z.array(uatFlowSummarySchema),
  agent_checks: z.array(uatAgentCheckSchema),
});

export const uatFlowDetailSchema = z.object({
  flow: uatFlowSummarySchema.extend({
    website: uatWebsiteSchema,
    steps: z.array(uatStepSchema),
    runs: z.array(uatRunSummarySchema),
  }),
});

const uatIssueSchema = z.object({
  status: issueStatus,
  number: z.number().int().nullable(),
  url: z.string().nullable(),
  error: z.string().nullable(),
});

export const uatRunDetailSchema = z.object({
  run: uatRunSummarySchema.extend({
    flow_id: z.string(),
    start_url: z.string(),
    summary: z.string(),
    steps: z.array(uatStepSchema),
    results: z.array(
      z.object({
        position,
        status: stepStatus,
        note: z.string(),
        observed_url: z.string().nullable(),
        has_screenshot: z.boolean(),
        box: z
          .object({ x: z.number(), y: z.number(), width: z.number(), height: z.number() })
          .nullable(),
        log: z.array(z.string()),
        issue: uatIssueSchema.nullable(),
        created_at: z.string(),
      })
    ),
  }),
});

export const uatWebsiteResultSchema = z.object({ website: uatWebsiteSchema });
export const uatCompletedSchema = z.object({ completed: z.literal(true) });
export const uatIssueResultSchema = z.object({ issue: uatIssueSchema });

export type UatWebsite = z.infer<typeof uatWebsiteSchema>;
export type UatRunSummary = z.infer<typeof uatRunSummarySchema>;
export type UatFlowSummary = z.infer<typeof uatFlowSummarySchema>;
export type UatAgentCheck = z.infer<typeof uatAgentCheckSchema>;
export type UatOverview = z.infer<typeof uatOverviewSchema>;
export type UatFlowDetail = z.infer<typeof uatFlowDetailSchema>["flow"];
export type UatRunDetail = z.infer<typeof uatRunDetailSchema>["run"];
export type UatStepResult = UatRunDetail["results"][number];
export type UatRunStatus = z.infer<typeof runStatus>;
export type UatStepStatus = z.infer<typeof stepStatus>;

export type UatWebsiteDraft = { name: string; base_url: string; environment: UatEnvironment };
export type UatFlowDraft = {
  website_id: string;
  name: string;
  start_path: string;
  steps: { action: string; expected: string }[];
  github_repository_id: string | null;
  auto_file_issues: boolean;
};

/** The one line a user pastes into their agent. The skill does the rest. */
export function uatRunPrompt(flowKey: string, fromStep?: number) {
  return fromStep && fromStep > 1
    ? `Use mokara-uat to run ${flowKey} from step ${fromStep}`
    : `Use mokara-uat to run ${flowKey}`;
}

/** Quote a URL as one POSIX shell argument, including literal apostrophes. */
export function shellQuote(value: string) {
  return "'" + value.replaceAll("'", "'\\''") + "'";
}

export const UAT_SKILL_AGENTS = [
  { id: "codex", label: "Codex" },
  { id: "claude-code", label: "Claude Code" },
  { id: "universal", label: "Other" },
] as const;
export type UatSkillAgent = (typeof UAT_SKILL_AGENTS)[number]["id"];

export function uatSkillInstallCommand(skillUrl: string, agent: UatSkillAgent) {
  return `npx skills@latest add ${shellQuote(skillUrl)} --skill mokara-uat --agent ${agent} --yes`;
}
