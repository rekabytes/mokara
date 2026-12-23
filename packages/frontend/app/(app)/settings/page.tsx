import { CONTACT } from "@/lib/legal.server";
import { getMcpConnectionUrl } from "@/lib/mcp-connection.server";
import { SettingsView } from "./SettingsView";
import "./settings.css";

// The contact address and the agent address are server settings, read when the
// page is requested, so one build works everywhere.
export default async function SettingsPage() {
  return <SettingsView contactEmail={CONTACT.email} endpoint={await getMcpConnectionUrl()} />;
}
