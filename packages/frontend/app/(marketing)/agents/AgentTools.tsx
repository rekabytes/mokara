"use client";

import { useState } from "react";
import { MCP_TOOL_GROUPS, type McpToolGroup } from "@/lib/mcp-tools";

/** Plain names for visitors; a new catalog group fails to compile until it has one. */
const CATEGORY: Record<McpToolGroup, string> = {
  Read: "Read your work",
  "Business KPI reads": "Read your work",
  "Create and edit": "Create and edit",
  "Business KPI check-ins": "Create and edit",
  "Agent execution reads": "Hand over work",
  "Authorize agent work": "Hand over work",
  "Execute agent work": "Hand over work",
  "Website UAT": "Test websites",
  "mDrive read": "Files in mDrive",
  "mDrive upload": "Files in mDrive",
  GitHub: "GitHub issues",
  Delete: "Delete",
};
const NAMES = [...new Set(Object.values(CATEGORY))];
const TOOLS = NAMES.flatMap((category) =>
  MCP_TOOL_GROUPS.filter((group) => CATEGORY[group.title] === category).flatMap((group) =>
    group.tools.map(([name, description]) => ({ category, name, description }))
  )
);
const plain = (value: string) => value.toLowerCase().replaceAll("_", " ");

export function AgentTools() {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<string | null>(null);
  const wanted = plain(query.trim());
  const found = TOOLS.filter(
    (tool) =>
      (category === null || tool.category === category) &&
      plain(`${tool.name} ${tool.description}`).includes(wanted)
  );

  return (
    <>
      <div className="site-find">
        <label className="sr-only" htmlFor="find-tool">
          Search tools
        </label>
        <input
          id="find-tool"
          type="search"
          placeholder="Search tools"
          autoComplete="off"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
        <output>
          {found.length === 0
            ? "No tools match"
            : `${found.length} ${found.length === 1 ? "tool" : "tools"}`}
        </output>
      </div>
      <div className="site-cats" role="group" aria-label="Tool groups">
        {[null, ...NAMES].map((name) => (
          <button
            key={name ?? "all"}
            type="button"
            aria-pressed={name === category}
            onClick={() => setCategory(name)}
          >
            {name ?? "All"}
            <span>
              {name ? TOOLS.filter((tool) => tool.category === name).length : TOOLS.length}
            </span>
          </button>
        ))}
      </div>
      <ul className="site-tlist" tabIndex={0} aria-label="Tools">
        {found.map((tool) => (
          <li key={tool.name}>
            <code>{tool.name}</code>
            <p>{tool.description}</p>
          </li>
        ))}
      </ul>
    </>
  );
}
