import { getMcpConnectionUrl } from "@/lib/mcp-connection.server";
import { skillCommand } from "@/lib/setup-command";
import { UatPage } from "./UatPage";
import "./uat.css";

// Server entry: the MCP endpoint comes from backend discovery
// (AUTH_PUBLIC_URL) at request time, never from a hardcoded host.
export default async function Page() {
  const endpoint = await getMcpConnectionUrl();
  const installSkill = endpoint && skillCommand(endpoint, "mokara-uat");
  return <UatPage endpoint={endpoint} installSkill={installSkill} />;
}
