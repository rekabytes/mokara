"use client";

import { useState } from "react";
import { MCP_PRESETS, type McpScope } from "@mokara/shared/agent-access";

const LEVEL_NOTES: Record<string, string> = {
  read: "It can look, and change nothing.",
  tasks: "It can create and edit. No deleting.",
  "tasks-github": "Tasks, plus issues in your active repositories.",
};
const PERMISSIONS: Record<McpScope, string> = {
  "mokara:read": "Read tasks, projects and progress",
  "mokara:write": "Create and edit tasks, steps and comments",
  "mokara:github": "Work with issues in your GitHub repositories",
  "mokara:uat": "Run your website tests",
  "mokara:drive:read": "Read files in mDrive",
  "mokara:drive:upload": "Upload files to mDrive",
  "mokara:agent:execute": "Work on tasks you mark ready",
  "mokara:agent:manage": "Mark tasks ready for an agent",
  "mokara:delete": "Delete tasks, comments and projects",
};

/** The same presets the approval screen offers. */
export function AgentAccess() {
  const [level, setLevel] = useState("tasks-github");
  const allowed: readonly string[] = MCP_PRESETS.find((preset) => preset.id === level)!.scopes;

  return (
    <div className="site-lvl-in">
      <div>
        <h2>You decide how far it goes.</h2>
        <p className="site-lede">
          Start from a level, then turn single permissions on or off. You also choose which
          workspaces it can see.
        </p>
        <div className="site-levels" role="group" aria-label="Access level">
          {MCP_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              aria-pressed={preset.id === level}
              onClick={() => setLevel(preset.id)}
            >
              <b>{preset.title}</b>
              <span>{LEVEL_NOTES[preset.id]}</span>
            </button>
          ))}
        </div>
      </div>
      <div className="site-sheet">
        <h3>What this level allows</h3>
        <ul>
          {Object.entries(PERMISSIONS).map(([scope, label]) => {
            const on = allowed.includes(scope);
            return (
              <li key={scope} className={on ? "site-on" : undefined}>
                <span className="site-sw">{on ? "On" : "Off"}</span>
                {label}
              </li>
            );
          })}
        </ul>
        <p>Anything that’s off can be turned on by itself when you approve.</p>
      </div>
    </div>
  );
}
