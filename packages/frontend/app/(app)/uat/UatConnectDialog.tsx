"use client";
import { useState, type ReactNode } from "react";
import { AppDialog } from "@/components/AppDialog";
import { CopyBox } from "@/components/CopyBox";
import {
  UAT_SKILL_AGENTS,
  uatSkillInstallCommand,
  type UatAgentCheck,
  type UatSkillAgent,
} from "@/lib/uat";
import { StepMark } from "./UatBits";
import type { AgentSetup } from "./UatPage";
import { timeAgo } from "./uat-model";

export function UatConnectDialog({
  setup: { endpoint, skillUrl },
  checks,
  onClose,
}: {
  setup: AgentSetup;
  checks: UatAgentCheck[];
  onClose: () => void;
}) {
  const [agent, setAgent] = useState<UatSkillAgent>("claude-code");
  const mine = checks.filter((check) => check.mine);
  // A browser check can only come from an agent that did the first two steps.
  const seen = mine[0] ?? null;
  const ready = mine.find((check) => check.ready) ?? null;
  const name = (check: UatAgentCheck) => check.connection_name ?? check.agent;
  return (
    <AppDialog
      size="medium"
      title="Connect an agent"
      help="Do this once for each agent. It then runs your tests in its own browser."
      onSubmit={onClose}
      onClose={onClose}
      footer={<button className="app-button">Done</button>}
    >
      <div className="app-choice uat-pick" role="group" aria-label="Agent">
        {UAT_SKILL_AGENTS.map(({ id, label }) => (
          <button key={id} type="button" aria-pressed={agent === id} onClick={() => setAgent(id)}>
            {label}
          </button>
        ))}
      </div>
      {!endpoint || !skillUrl ? (
        <p className="work-tip" role="alert">
          The connection details aren’t available right now. Reload this page to try again.
        </p>
      ) : (
        <ol className="uat-todo">
          <Item number={1} done={seen !== null} title="Install the testing skill">
            <p>Run this in your project’s terminal.</p>
            <CopyBox value={uatSkillInstallCommand(skillUrl, agent)} />
          </Item>
          <Item number={2} done={seen !== null} title="Add Mokara to the agent">
            <p>Add this as a remote MCP server, sign in, and turn on “Run website UAT”.</p>
            <CopyBox value={endpoint} />
          </Item>
          <Item number={3} done={ready !== null} title="Check the browser">
            <p>
              {ready
                ? `${name(ready)} opened its browser ${timeAgo(ready.checked_at).toLowerCase()}. You’re ready.`
                : seen
                  ? `${name(seen)} couldn’t open a browser. ${seen.detail}`
                  : "Ask your agent: “Use mokara-uat to check the browser.”"}
            </p>
          </Item>
        </ol>
      )}
    </AppDialog>
  );
}

function Item({
  number,
  done,
  title,
  children,
}: {
  number: number;
  done: boolean;
  title: string;
  children: ReactNode;
}) {
  return (
    <li>
      <StepMark state={done ? "passed" : "untried"} number={number} />
      <div>
        <h3>
          {title}
          {done && <span className="sr-only">, done</span>}
        </h3>
        {children}
      </div>
    </li>
  );
}
