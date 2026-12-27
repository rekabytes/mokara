import { momentText } from "@mokara/shared/format";
import { LineIcon } from "@/components/LineIcon";
import { agentActions, executionLabels, type AgentDetail } from "@/lib/agent-execution";

type Action = "readiness" | "pause" | "requeue" | "cancel";

export function AgentExecutionDetails({
  detail,
  blocked,
  onAction,
  onMore,
  onRefresh,
}: {
  detail: AgentDetail;
  blocked: boolean;
  onAction: (action: Action, value?: boolean) => void;
  onMore: () => void;
  onRefresh?: () => void;
}) {
  const actions = agentActions(detail);
  const { execution } = detail;
  const { title, line } = headline(detail, actions.live);
  return (
    <>
      <div className="agent-head">
        <div>
          <h3>{title}</h3>
          <p>
            {line}
            {detail.paused ? " Synchronization is paused." : ""}
          </p>
        </div>
        <div className="agent-actions">
          {actions.canReady && (
            <Quiet disabled={blocked} onClick={() => onAction("readiness", true)}>
              Ready for agent
            </Quiet>
          )}
          {detail.ready && (
            <Quiet disabled={blocked} onClick={() => onAction("readiness", false)}>
              Withdraw
            </Quiet>
          )}
          {actions.canCancel && (
            <Quiet disabled={blocked} onClick={() => onAction("cancel")}>
              Request cancellation
            </Quiet>
          )}
          {actions.canRequeue && (
            <Quiet disabled={blocked} onClick={() => onAction("requeue")}>
              {execution?.state === "unknown" ? "Recover and requeue" : "Requeue for agent"}
            </Quiet>
          )}
        </div>
      </div>

      {execution && (
        <div className="agent-run">
          {execution.progress && <p>{execution.progress}</p>}
          {execution.progress_percent !== null && (
            <div
              className="app-meter"
              role="progressbar"
              aria-label="Execution progress"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={execution.progress_percent}
            >
              <i style={{ width: `${execution.progress_percent}%` }} />
            </div>
          )}
          {detail.new_information && (
            <p role="status">
              This task changed after the agent accepted it. The agent is still working from the
              earlier version.
            </p>
          )}
          {execution.state === "cancel_requested" && (
            <p role="status">The agent has not confirmed that it stopped.</p>
          )}
          {execution.state === "unknown" && (
            <p role="status">
              The agent stopped reporting, so the outcome is unknown. Review external changes before
              requeueing.
            </p>
          )}
          {execution.result && (
            <p>
              <strong>Result</strong>
              {execution.result}
            </p>
          )}
          {execution.failure && (
            <p>
              <strong>Failure</strong>
              {execution.failure}
            </p>
          )}
        </div>
      )}

      <details className="agent-more">
        <summary>
          <LineIcon name="chevron" size={14} weight={2.2} />
          History and sync
        </summary>
        {detail.history.length === 0 ? (
          <p>No agent has worked on this task yet.</p>
        ) : (
          <ol>
            {detail.history.map((item) => (
              <li key={item.id}>
                <strong>
                  {executionLabels[item.state]}, {item.client_name}
                </strong>
                <span>{momentText(item.claimed_at)}</span>
                <p>{item.result || item.failure || item.progress}</p>
              </li>
            ))}
          </ol>
        )}
        <p>Only a connected agent can pick up a task you mark as ready.</p>
        <div className="agent-links">
          {detail.next_history_cursor && (
            <button type="button" disabled={blocked} onClick={onMore}>
              Load more executions
            </button>
          )}
          <button
            type="button"
            disabled={blocked}
            onClick={() => onAction("pause", !detail.paused)}
          >
            {detail.paused ? "Resume synchronization" : "Pause synchronization"}
          </button>
          {onRefresh && (
            <button type="button" disabled={blocked} onClick={onRefresh}>
              Refresh
            </button>
          )}
        </div>
      </details>
    </>
  );
}

function headline(detail: AgentDetail, live: boolean): { title: string; line: string } {
  const { execution } = detail;
  const seen = execution ? `Last check-in ${momentText(execution.heartbeat_at)}.` : "";
  if (execution && live) {
    const title =
      execution.state === "cancel_requested"
        ? "Cancellation requested"
        : execution.state === "claimed"
          ? `${execution.client_name} picked this up`
          : `${execution.client_name} is working`;
    return { title, line: seen };
  }
  if (detail.ready)
    return { title: "Ready for agent", line: "Waiting for a connected agent to pick this up." };
  if (execution)
    return {
      title: `${executionLabels[execution.state]}, ${execution.client_name}`,
      line: seen,
    };
  return {
    title: "Agent work",
    line: "Not ready. Agents can read this task but can’t start it.",
  };
}

function Quiet({
  disabled,
  onClick,
  children,
}: {
  disabled: boolean;
  onClick: () => void;
  children: string;
}) {
  return (
    <button type="button" className="app-button is-quiet" disabled={disabled} onClick={onClick}>
      {children}
    </button>
  );
}
