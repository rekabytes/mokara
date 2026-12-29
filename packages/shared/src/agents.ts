// The coding agents Mokara setup connects, and the folders each one reads. The setup
// command follows this list, and the guide and /setup.md show it. "~" is the home folder.

const SHARED_SKILLS = "~/.agents/skills";

export const SETUP_AGENTS = [
  {
    id: "claude-code",
    name: "Claude Code",
    settings: "~/.claude.json",
    rules: "~/.claude/CLAUDE.md",
    skills: "~/.claude/skills",
  },
  {
    id: "codex",
    name: "Codex",
    settings: "~/.codex/config.toml",
    rules: "~/.codex/AGENTS.md",
    skills: SHARED_SKILLS,
  },
  {
    id: "opencode",
    name: "OpenCode",
    settings: "~/.config/opencode/opencode.json",
    rules: "~/.config/opencode/AGENTS.md",
    rulesNote: "or Claude Code’s file if OpenCode has none of its own",
    skills: SHARED_SKILLS,
  },
  {
    id: "pi",
    name: "Pi",
    settings: "~/.pi/agent/mcp.json",
    rules: "~/.pi/agent/AGENTS.md",
    skills: SHARED_SKILLS,
  },
  {
    // Cursor was renamed in November 2026. It kept its ~/.cursor folder.
    id: "cursor",
    name: "Grok Build (Cursor)",
    settings: "~/.cursor/mcp.json",
    rules: null,
    rulesNote: "Paste the rule under Customize → Rules",
    skills: SHARED_SKILLS,
  },
  {
    id: "vscode",
    name: "VS Code",
    // The folder is different on each system.
    settings: "mcp.json in the VS Code user folder",
    rules: "~/.copilot/copilot-instructions.md",
    rulesNote: "used by Copilot sessions",
    skills: SHARED_SKILLS,
  },
  {
    // Windsurf was renamed in June 2026. Older versions keep their own settings file.
    id: "windsurf",
    name: "Devin (Windsurf)",
    settings: "~/.config/devin/mcp_config.json",
    rules: "~/.config/devin/AGENTS.md",
    rulesNote: "or paste it into your global rules on Windsurf versions before June 2026",
    skills: SHARED_SKILLS,
  },
  {
    id: "gemini",
    name: "Gemini CLI",
    settings: "~/.gemini/settings.json",
    rules: "~/.gemini/GEMINI.md",
    skills: SHARED_SKILLS,
  },
  {
    id: "antigravity",
    name: "Antigravity",
    settings: "~/.gemini/config/mcp_config.json",
    rules: "~/.gemini/GEMINI.md",
    rulesNote: "shared with Gemini CLI",
    skills: "~/.gemini/config/skills",
  },
] as const satisfies readonly {
  id: string;
  name: string;
  /** Where the connection is saved. */
  settings: string;
  /** The global rules file, or null when the person adds the rule by hand. */
  rules: string | null;
  rulesNote?: string;
  /** Where its skills go. Each skill has a folder of its own in here. */
  skills: string;
}[];
export type SetupAgentId = (typeof SETUP_AGENTS)[number]["id"];

export const setupAgent = (id: SetupAgentId) => SETUP_AGENTS.find((agent) => agent.id === id)!;

/** Skills Mokara's own site serves, at /skills/<name>/SKILL.md. */
export const MOKARA_SKILLS = ["mokara", "mokara-uat"] as const;
export type MokaraSkill = (typeof MOKARA_SKILLS)[number];

/** The setup command as a file on Mokara's own site. npx keeps what it downloads, so the
 * version is in the name and a new release is always fetched. */
export const setupPackagePath = (version: string) => `/setup/mokara-${version}.tgz`;

/** The rule that makes Mokara an agent's default for task work. */
export const DEFAULT_RULE =
  "When I ask about tasks, projects, KPIs or planned work, use Mokara unless I name another tool. " +
  "Don't create or change anything in Mokara unless I ask. Asking you to work on a task covers " +
  "moving it to In progress when you start and to Done when it's finished.";
