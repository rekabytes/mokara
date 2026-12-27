import { count } from "@mokara/shared/format";
import { MCP_TOOL_GROUPS } from "@/lib/mcp-tools";

const heading = ({ title, tools }: (typeof MCP_TOOL_GROUPS)[number]) =>
  `${title} · ${count(tools.length, "tool")}`;

export function ToolCatalog() {
  return MCP_TOOL_GROUPS.map((group) => (
    <div key={group.title}>
      <h3>{heading(group)}</h3>
      <p>
        Required permission: <code>{group.scope}</code>.
      </p>
      <div className="site-table">
        <table>
          <caption className="sr-only">{heading(group)}</caption>
          <thead>
            <tr>
              <th scope="col">Tool</th>
              <th scope="col">What it does</th>
            </tr>
          </thead>
          <tbody>
            {group.tools.map(([name, description]) => (
              <tr key={name}>
                <td>
                  <code>{name}</code>
                </td>
                <td>{description}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  ));
}
