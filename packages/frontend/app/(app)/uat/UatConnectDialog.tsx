"use client";
import { useState } from "react";
import {
  UAT_SKILL_AGENTS,
  uatSkillInstallCommand,
  type UatAgentCheck,
  type UatSkillAgent,
} from "@/lib/uat";
import { timeAgo } from "./uat-model";
import { CopyButton, UatDialog } from "./UatDialog";
import { TickIcon } from "./UatBits";

export function UatConnectDialog({
  endpoint,
  skillUrl,
  checks,
  onClose,
}: {
  endpoint: string | null;
  skillUrl: string | null;
  checks: UatAgentCheck[];
  onClose: () => void;
}) {
  const [agent, setAgent] = useState<UatSkillAgent>("codex");
  const mine = checks.filter((check) => check.mine);
  const latest = mine[0] ?? null;
  const ready = mine.find((check) => check.ready) ?? null;
  const command = skillUrl ? uatSkillInstallCommand(skillUrl, agent) : null;

  return (
    <UatDialog
      title="Connect an agent"
      description="Run this in your project's terminal. It installs the website testing skill for your agent."
      onClose={onClose}
      footer={
        <button type="button" className="btn-base btn-ghost" onClick={onClose}>
          Done
        </button>
      }
    >
      <div className="uat-seg" role="group" aria-label="Agent">
        {UAT_SKILL_AGENTS.map((item) => (
          <button
            type="button"
            key={item.id}
            aria-pressed={agent === item.id}
            onClick={() => setAgent(item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>
      {command && endpoint ? (
        <>
          <div className="uat-cmd">
            <code>{command}</code>
            <CopyButton value={command} />
          </div>
          <label className="uat-label">
            Mokara MCP server
            <span className="uat-cmd">
              <code>{endpoint}</code>
              <CopyButton value={endpoint} />
            </span>
            <span className="uat-hint">
              Add it to your agent as a remote MCP server, sign in and turn on Run website UAT for
              this workspace.
            </span>
          </label>
        </>
      ) : (
        <p className="uat-notice" data-tone="danger" role="alert">
          Connection details are temporarily unavailable. Reload this page to see the command.
        </p>
      )}
      <ul className="uat-checklist">
        <ChecklistItem done={latest !== null} index={1}>
          Install the skill with the command above
        </ChecklistItem>
        <ChecklistItem done={latest !== null} index={2}>
          Sign in to Mokara and approve website testing
          {latest && <small>Seen from {latest.connection_name ?? latest.agent}</small>}
        </ChecklistItem>
        <ChecklistItem done={ready !== null} index={3}>
          Browser check passed
          <small>
            {ready
              ? `${ready.browser_tool || ready.agent} · ${timeAgo(ready.checked_at)}`
              : latest
                ? latest.detail || "The agent could not open a browser."
                : "Ask your agent: “Use mokara-uat to check the browser.”"}
          </small>
        </ChecklistItem>
      </ul>
    </UatDialog>
  );
}

function ChecklistItem({
  done,
  index,
  children,
}: {
  done: boolean;
  index: number;
  children: React.ReactNode;
}) {
  return (
    <li>
      <span className="uat-tick" data-done={done} aria-hidden="true">
        {done ? <TickIcon /> : index}
      </span>
      <span className="uat-check-text">{children}</span>
      <span className="sr-only">{done ? "Done" : "Not done"}</span>
    </li>
  );
}
