# mokara

Connects the coding agents on your computer to Mokara with one approval.

You normally don't run this yourself. Paste this line into any coding agent,
using your Mokara site's address:

```text
Set up Mokara: read https://<your-mokara-site>/setup.md and follow it.
```

The agent runs this CLI, gives you a link and a code, and you approve once in
the browser. Each agent gets its own connection, valid for 90 days, which you
can revoke in **Settings → AI connections**.

## Commands

```text
mokara setup plan   --server <mcp-url> [--agents a,b] [--json]
mokara setup start  --server <mcp-url> [--agents a,b] [--no-open] [--json]
mokara setup finish [--wait <seconds>] [--json]
mokara setup        --server <mcp-url>      (interactive, in a terminal)
```

`--server` is your site's MCP address, ending in `/api/mcp`.

- `plan` lists the agents it found and the config file each one uses.
- `start` asks Mokara for an approval code and prints the link.
- `finish` waits for your approval (120 seconds by default, up to 900), writes
  each agent's MCP config, installs the Mokara skill and checks the connection.

Exit codes: 0 done, 1 error, 2 still waiting (run `finish` again), 3 declined,
4 expired (run `start` again).

## Supported agents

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

Tokens go straight into these files and are never printed. New files are
created readable only by you. Running setup again replaces the old Mokara
connections. The CLI won't edit JSON files with comments; it tells you which
file to fix instead.

Requires Node.js 20 or later.
