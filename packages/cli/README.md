# mokara

Connects the coding agents on your computer to Mokara with one approval.

You normally don't run this yourself. Paste this line into any coding agent,
using your Mokara site's address:

```text
Set up Mokara: read https://<your-mokara-site>/setup.md and follow it.
```

The agent runs this CLI, gives you a link and a code, and you approve once in
the browser. Each agent gets its own connection, valid for 90 days, which you
can revoke in **Settings → Agents**.

## Commands

```text
mokara setup plan   --server <mcp-url> [--agents a,b] [--default on|off] [--json]
mokara setup start  --server <mcp-url> [--agents a,b] [--default on|off] [--no-open] [--json]
mokara setup finish [--wait <seconds>] [--json]
mokara setup        --server <mcp-url>      (interactive, in a terminal)
mokara skill <name> --server <mcp-url> [--agents a,b]
```

`--server` is your site's MCP address, ending in `/api/mcp`.

- `plan` lists the agents it found and the config file each one uses.
- `start` asks Mokara for an approval code and prints the link.
- `skill` installs or updates one skill, `mokara` or `mokara-uat`.
- `finish` waits for your approval (120 seconds by default, up to 900), writes
  each agent's MCP config, adds the rule below, installs the Mokara skill and
  checks the connection.

Your site serves this command itself, at `/setup/mokara-<version>.tgz`, and the
skills it installs. It uses no package registry and no other installer.
`node scripts/pack.mjs` makes the file; the frontend runs it on start and build.

Exit codes: 0 done, 1 error, 2 still waiting (run `finish` again), 3 declined,
4 expired (run `start` again).

## Use Mokara by default

Setup adds this rule to each agent's global rules file, so the agent uses Mokara
for task work in every project:

> When I ask about tasks, projects, KPIs or planned work, use Mokara unless I
> name another tool. Don't create or change anything in Mokara unless I ask.
> Asking you to work on a task covers moving it to In progress when you start and
> to Done when it's finished.

The rule sits between `mokara:start` and `mokara:end` comments. Running setup
again updates it, and the rest of the file is kept as it is. Pass
`--default off` to `start` to leave it out, or to remove it if an earlier setup
added it. You can also delete those lines yourself.

| Agent       | Rules file                                                                                  |
| ----------- | ------------------------------------------------------------------------------------------- |
| Claude Code | `~/.claude/CLAUDE.md`                                                                       |
| Codex       | `~/.codex/AGENTS.md`, or `AGENTS.override.md` when it is in use                             |
| OpenCode    | `~/.config/opencode/AGENTS.md`, or `~/.claude/CLAUDE.md` if OpenCode has no file of its own |
| Pi          | `~/.pi/agent/AGENTS.md`, or `CLAUDE.md` there if that is the one you have                   |
| VS Code     | `~/.copilot/copilot-instructions.md` (Copilot sessions)                                     |
| Gemini CLI  | `~/.gemini/GEMINI.md`                                                                       |
| Antigravity | `~/.gemini/GEMINI.md`, shared with Gemini CLI                                               |
| Cursor      | Add it by hand under **Customize → Rules**                                                  |
| Windsurf    | Add it by hand to your global rules                                                         |

## Supported agents

The list lives in `packages/shared/src/agents.ts`. Skills go to `~/.agents/skills`,
except Claude Code (`~/.claude/skills`) and Antigravity (`~/.gemini/config/skills`).

| Agent       | Config                                    |
| ----------- | ----------------------------------------- |
| Claude Code | `claude mcp add-json` (user scope)        |
| Codex       | `~/.codex/config.toml` (or `$CODEX_HOME`) |
| OpenCode    | `~/.config/opencode/opencode.json`        |
| Pi          | `~/.pi/agent/mcp.json`                    |
| Cursor      | `~/.cursor/mcp.json`                      |
| VS Code     | `mcp.json` in the VS Code user folder     |
| Windsurf    | `~/.codeium/windsurf/mcp_config.json`     |
| Gemini CLI  | `~/.gemini/settings.json`                 |
| Antigravity | `~/.gemini/config/mcp_config.json`        |

Tokens go straight into these files and are never printed. New files are
created readable only by you. Running setup again replaces the old Mokara
connections. The CLI won't edit JSON files with comments; it tells you which
file to fix instead.

Requires Node.js 20 or later.
