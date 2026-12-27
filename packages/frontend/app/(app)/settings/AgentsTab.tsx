"use client";
import { shortDay, timeAgo } from "@mokara/shared/format";
import { useState } from "react";
import { LineIcon } from "@/components/LineIcon";
import { ReadFailed } from "@/components/ReadFailed";
import type { TeamWithRole } from "@/lib/api";
import { accessText, operationName, RESULTS } from "./settings-model";
import type { useAgents } from "./use-agents";

export function workspaceNames(ids: string[], containers: TeamWithRole[]) {
  const names = ids.flatMap((id) => containers.find((row) => row.id === id)?.name ?? []);
  return names.join(", ") || "No workspace you’re still in";
}

export function AgentsTab({
  agents: { list, failed, activity, activityFailed, refresh },
  containers,
  openId,
  onOpen,
  onConnect,
}: {
  agents: ReturnType<typeof useAgents>;
  containers: TeamWithRole[];
  openId?: string;
  onOpen: (id: string) => void;
  onConnect: () => void;
}) {
  const [unfolded, setUnfolded] = useState(false);
  if (!list)
    return failed ? (
      <ReadFailed message={failed.message} onRetry={refresh} />
    ) : (
      <p className="work-none work-wait" role="status">
        Loading agents…
      </p>
    );
  return (
    <>
      {list.length === 0 ? (
        <div className="work-none">
          <h2>Let your agent work with you</h2>
          <p>
            Connect Claude Code, Codex or another agent. It can read and update your tasks, and you
            choose what it’s allowed to do.
          </p>
          <button type="button" className="app-button" onClick={onConnect}>
            <LineIcon name="plus" weight={2.4} />
            Connect an agent
          </button>
        </div>
      ) : (
        <ul className="work-rows agent-rows">
          {list.map((agent) => (
            <li key={agent.id}>
              <button
                type="button"
                className="work-row"
                data-open={agent.id === openId || undefined}
                onClick={() => onOpen(agent.id)}
              >
                <span className="agent-mark">
                  <LineIcon name="agent" size={20} />
                </span>
                <span className="work-row-name">
                  <b>{agent.name}</b>
                  <small>{accessText(agent)}</small>
                </span>
                <span className="work-row-note agent-where">
                  {workspaceNames(agent.workspace_ids, containers)}
                </span>
                <span className="work-row-note is-end">Until {shortDay(agent.expires_at)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {activityFailed && <ReadFailed message={activityFailed.message} onRetry={refresh} />}
      {activity && activity.length > 0 && (
        <>
          <button
            type="button"
            className="work-group"
            aria-expanded={unfolded}
            onClick={() => setUnfolded(!unfolded)}
          >
            <LineIcon name="chevron" size={14} weight={2.2} />
            What agents changed
            <span>{activity.length}</span>
          </button>
          {unfolded && (
            <>
              <ul className="work-rows agent-log">
                {activity.map((row) => (
                  <li key={row.id}>
                    <div className="work-row">
                      <span className="work-row-name">
                        <b>{operationName(row.operation)}</b>
                        <small>
                          {list.find((agent) => agent.id === row.connection_id)?.name ??
                            "An agent that no longer has access"}
                        </small>
                      </span>
                      <span className="work-row-note" data-result={row.status}>
                        {RESULTS[row.status]}
                      </span>
                      <time className="work-row-note is-end" dateTime={row.created_at}>
                        {timeAgo(row.created_at)}
                      </time>
                    </div>
                  </li>
                ))}
              </ul>
              {activity.some((row) => row.status === "pending") && (
                <p className="settings-note">
                  Not confirmed means Mokara didn’t hear back. Check the task or file before you ask
                  the agent to try again.
                </p>
              )}
            </>
          )}
        </>
      )}
    </>
  );
}
