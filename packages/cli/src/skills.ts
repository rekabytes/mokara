import { join } from "node:path";
import { setupAgent, type MokaraSkill, type SetupAgentId } from "@mokara/shared/agents";
import { fromHome, writeAtomic } from "./files.js";

/** Downloads a skill from the Mokara site and saves it for each agent. Agents that read
 * the same folder share one copy. Returns the files written, or null when it failed. */
export async function installSkill(origin: string, skill: MokaraSkill, agents: SetupAgentId[]) {
  try {
    const response = await fetch(`${origin}/skills/${skill}/SKILL.md`, {
      redirect: "error",
      signal: AbortSignal.timeout(20_000),
    });
    const text = await response.text();
    // A sign-in or error page must never be saved as instructions for an agent.
    if (!response.ok || !new RegExp(`^---\\r?\\nname: ${skill}\\r?\\n`).test(text)) return null;
    const files = [...new Set(agents.map((id) => setupAgent(id).skills))].map((folder) =>
      join(fromHome(folder), skill, "SKILL.md")
    );
    for (const file of files) await writeAtomic(file, text);
    return files;
  } catch {
    return null;
  }
}
