"use client";
import { timeAgo } from "@mokara/shared/format";
import type { ReactNode } from "react";
import { AppDialog } from "@/components/AppDialog";
import { CopyBox } from "@/components/CopyBox";
import type { UatAgentCheck } from "@/lib/uat";
import { StepMark } from "./UatBits";
import type { AgentSetup } from "./UatPage";

export function UatConnectDialog({
  setup: { endpoint, installSkill },
  checks,
  onClose,
}: {
  setup: AgentSetup;
  checks: UatAgentCheck[];
  onClose: () => void;
}) {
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
      {!endpoint || !installSkill ? (
        <p className="work-tip" role="alert">
          The connection details aren’t available right now. Reload this page to try again.
        </p>
      ) : (
        <ol className="uat-todo">
          <Item number={1} done={seen !== null} title="Install the testing skill">
            <p>Run this in a terminal. It installs the skill for every agent on your computer.</p>
            <CopyBox value={installSkill} />
          </Item>
          <Item number={2} done={seen !== null} title="Add Mokara to the agent">
            <p>Add this as a remote MCP server, sign in, and turn on “Run website UAT”.</p>
            <CopyBox value={endpoint} />
          </Item>
          <Item number={3} done={ready !== null} title="Check the browser">
            <p>
              {ready
                ? `${name(ready)} opened its browser ${timeAgo(ready.checked_at)}. You’re ready.`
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
