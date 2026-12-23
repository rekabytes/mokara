"use client";
import { AnimatePresence } from "framer-motion";
import { AppDialog } from "@/components/AppDialog";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { CopyBox } from "@/components/CopyBox";
import { api, type McpConnection, type TeamWithRole } from "@/lib/api";
import { TokenDialog } from "./TokenDialog";

export type AgentDialog =
  | { kind: "connect" | "token" }
  | { kind: "ready"; name: string; token: string }
  | { kind: "remove"; agent: McpConnection };

export function AgentDialogs({
  dialog,
  endpoint,
  containers,
  onDialog,
  onChanged,
}: {
  dialog: AgentDialog | null;
  endpoint: string | null;
  containers: TeamWithRole[];
  onDialog: (dialog: AgentDialog | null) => void;
  onChanged: () => void;
}) {
  const close = () => onDialog(null);
  const address = endpoint ? (
    <CopyBox value={endpoint} />
  ) : (
    <p className="work-tip" role="alert">
      The address isn’t available right now. Reload this page to try again.
    </p>
  );
  return (
    <AnimatePresence>
      {dialog?.kind === "connect" && (
        <AppDialog
          key="connect"
          size="medium"
          title="Connect an agent"
          help="Do this once for each agent."
          onSubmit={() => {
            close();
            onChanged();
          }}
          onClose={close}
          footer={
            <>
              <button
                type="button"
                className="agent-token-link"
                onClick={() => onDialog({ kind: "token" })}
              >
                Use a token instead
              </button>
              <button className="app-button">Done</button>
            </>
          }
        >
          <ol className="agent-steps">
            <li>
              <h3>Add Mokara to the agent</h3>
              <p>Add this address as a remote MCP server.</p>
              {address}
            </li>
            <li>
              <h3>Sign in when it asks</h3>
              <p>Your browser opens. Choose the workspaces and what the agent can do.</p>
            </li>
          </ol>
        </AppDialog>
      )}
      {dialog?.kind === "token" && (
        <TokenDialog
          key="token"
          containers={containers}
          onCreated={(name, token) => {
            onDialog({ kind: "ready", name, token });
            onChanged();
          }}
          onClose={close}
        />
      )}
      {dialog?.kind === "ready" && (
        // Only the button closes this one. The token can't be shown again.
        <AppDialog
          key="ready"
          size="medium"
          title="Copy this token now"
          help={`You won’t see it again. Anyone who has it can do what you allowed ${dialog.name} to do.`}
          onSubmit={close}
          onClose={() => {}}
          footer={<button className="app-button">I’ve saved it</button>}
        >
          <p className="app-dialog-field">Address</p>
          {address}
          <p className="app-dialog-field">Authorization header</p>
          <CopyBox value={`Bearer ${dialog.token}`} />
        </AppDialog>
      )}
      {dialog?.kind === "remove" && (
        <ConfirmDialog
          key="remove"
          title={`Remove ${dialog.agent.name}?`}
          help="It loses access to Mokara right away. What it already did stays."
          action="Remove access"
          danger
          failed="Couldn’t remove the agent. Try again."
          onConfirm={() => api.revokeMcpConnection(dialog.agent.id)}
          onDone={() => {
            close();
            onChanged();
          }}
          onClose={close}
        />
      )}
    </AnimatePresence>
  );
}
