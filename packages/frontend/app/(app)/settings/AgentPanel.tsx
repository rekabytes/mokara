"use client";
import { LineIcon } from "@/components/LineIcon";
import { PanelContent } from "@/components/SidePanel";
import type { McpConnection, TeamWithRole } from "@/lib/api";
import { MCP_PERMISSIONS } from "@mokara/shared/agent-access";
import { workspaceNames } from "./AgentsTab";
import { fullDay } from "@mokara/shared/format";
import { accessText } from "./settings-model";

export function AgentPanel({
  agent,
  containers,
  onRemove,
  onClose,
}: {
  agent: McpConnection;
  containers: TeamWithRole[];
  onRemove: () => void;
  onClose: () => void;
}) {
  const allowed = MCP_PERMISSIONS.filter(({ scope }) => agent.scopes.includes(scope));
  return (
    <PanelContent
      label={agent.name}
      onClose={onClose}
      top={
        <div className="work-detail-top">
          <span className="agent-kind">{accessText(agent)}</span>
          <button type="button" className="app-icon-button" aria-label="Close" onClick={onClose}>
            <LineIcon name="close" size={18} weight={2} />
          </button>
        </div>
      }
    >
      <h2>{agent.name}</h2>
      <dl className="app-props">
        <dt>Works in</dt>
        <dd className="agent-prop">{workspaceNames(agent.workspace_ids, containers)}</dd>
        <dt>Connected</dt>
        <dd className="agent-prop">{fullDay(agent.created_at)}</dd>
        <dt>Access ends</dt>
        <dd className="agent-prop">{fullDay(agent.expires_at)}</dd>
      </dl>
      <div className="work-buttons">
        <button type="button" className="app-button is-quiet settings-danger" onClick={onRemove}>
          Remove access
        </button>
      </div>
      <section>
        <h3>What it can do</h3>
        <ul className="agent-can">
          {allowed.map(({ scope, title, description }) => (
            <li key={scope}>
              <LineIcon name="tick" size={17} weight={2.4} />
              <b>{title}</b>
              <p>{description}</p>
            </li>
          ))}
        </ul>
        <p className="settings-note">
          To change this, remove its access and connect the agent again.
        </p>
      </section>
    </PanelContent>
  );
}
