import { getMcpConnectionUrl } from "@/lib/mcp-connection.server";
import { setupCommand, shellQuote } from "@/lib/setup-command";
import { DEFAULT_RULE, SETUP_AGENTS } from "@mokara/shared/agents";

// Instructions a coding agent reads and follows to connect every agent on the
// user's computer. The server URL comes from backend discovery per request, so
// one image serves every deployment.
export const dynamic = "force-dynamic";

function instructions(server: string) {
  const cli = setupCommand(server);
  const quoted = shellQuote(server);
  return `# Set up Mokara

You are connecting Mokara, a workspace for tasks, projects and KPIs, to the coding agents on this
computer. Run each command yourself. The user should only need to approve once in the browser.
Node.js 20 or later is required.

Setup works the same way for every agent below. It finds the ones on this computer and connects
them all, whichever one is reading this:

${SETUP_AGENTS.map(({ id, name }) => `- ${name}: \`${id}\``).join("\n")}

If this agent is not in the list, it can still run setup for the others. To connect it too, tell
the user to follow the steps by hand at ${new URL("/docs/mcp", server).href}.

## Rules

- Never print, copy or repeat access tokens, and do not open the agent config files to show them.
  The setup command writes tokens straight into each agent's config.
- Do not edit agent config or rules files for Mokara yourself. Let the command do it.
- The commands need internet access and write to files in the user's home folder. If your sandbox
  blocks either, ask the user to allow the command. Give each command up to 3 minutes.
- If a command fails, tell the user the message it printed, in plain words.

## Steps

1. See what will change. Run:

   \`\`\`
   ${cli} setup plan --server ${quoted}
   \`\`\`

   Tell the user which agents it found and ask whether to continue. If they want only some of
   them, add \`--agents\` with their ids (comma separated) to the next command.

   Also tell the user that setup makes Mokara the default for task work, by adding this rule to
   each agent's global rules file:

   > ${DEFAULT_RULE}

   It is on by default. If the user does not want it, add \`--default off\` to the next command.

2. Start sign-in. Run:

   \`\`\`
   ${cli} setup start --server ${quoted}
   \`\`\`

   It prints a link and a code, and may open the browser. Give the user the link and the code
   exactly as printed. Tell them to:
   - check the code on the page matches;
   - pick an access level: **Read only** to look things up, **Tasks** to create and edit tasks,
     **Tasks + GitHub** to also work with GitHub issues;
   - choose their workspaces and approve.

   Ask them to tell you when they have approved. The link expires in 10 minutes.

3. Finish. After the user says they approved, run:

   \`\`\`
   ${cli} setup finish
   \`\`\`

   Exit codes:
   - 0: done. Report which agents were connected, the workspaces it found, and which agents now
     use Mokara by default. If it names agents where the user must add the rule by hand, pass
     that on with the rule text.
   - 2: still waiting. Remind the user of the link, wait for them, then run \`finish\` again.
   - 3: the user declined. Nothing changed.
   - 4: the link expired. Start again from step 2.

4. Tell the user to restart any agent that was open during setup, including this one, so it
   loads Mokara. Then they can ask any of them: "List my Mokara workspaces."

## Later

- Run the same steps again to change the access level, add agents or renew connections. The new
  connections replace the old ones for the same agents.
- Mokara only shows the tools a connection may use. If a tool you need is missing (for example
  \`create_task\` on a Read only connection), or Mokara says a permission is missing, run setup
  again and choose a wider access level. Deleting, mDrive and agent work are separate permissions
  under Detailed permissions on the approval page.
- To stop using Mokara by default, run setup again with \`--default off\` on the start command, or
  delete the lines from \`mokara:start\` to \`mokara:end\` in the agent's rules file.
- Connections can be revoked one by one in Mokara under Settings, Agents.
`;
}

export async function GET() {
  const server = await getMcpConnectionUrl();
  const headers = {
    "Content-Type": "text/markdown; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Robots-Tag": "noindex",
  };
  if (!server)
    return new Response(
      "# Mokara setup is unavailable\n\nConnection details could not be loaded. Try again in a few minutes.\n",
      { status: 503, headers }
    );
  return new Response(instructions(server), { headers });
}
