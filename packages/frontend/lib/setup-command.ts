import { setupPackagePath, type MokaraSkill } from "@mokara/shared/agents";
import frontend from "../package.json";

/** One shell argument. A plain address needs no quotes, and the Windows Command Prompt
 * would pass single quotes on as part of it. */
export function shellQuote(value: string) {
  if (/^[\w:/.-]+$/.test(value)) return value;
  return "'" + value.replaceAll("'", "'\\''") + "'";
}

/** Runs the setup command from this site. `endpoint` is the instance's MCP address. */
export function setupCommand(endpoint: string) {
  return `npx -y ${new URL(setupPackagePath(frontend.version), endpoint).href}`;
}

/** Installs a skill for every agent on the computer. */
export function skillCommand(endpoint: string, skill: MokaraSkill) {
  return `${setupCommand(endpoint)} skill ${skill} --server ${shellQuote(endpoint)}`;
}
