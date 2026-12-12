import { getMcpConnectionUrl } from "@/lib/mcp-connection.server";
import { UatPage } from "./UatPage";
import "./uat.css";

// Server entry: the MCP endpoint and skill URL come from backend discovery
// (AUTH_PUBLIC_URL) at request time, never from a hardcoded host.
export default async function Page() {
  const endpoint = await getMcpConnectionUrl();
  const skillUrl = endpoint ? new URL("/skills/mokara-uat/SKILL.md", endpoint).href : null;
  return <UatPage endpoint={endpoint} skillUrl={skillUrl} />;
}
