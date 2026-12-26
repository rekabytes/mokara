"use client";
import { TEXT, TOKEN_DAYS } from "@mokara/shared/limits";
import { useState } from "react";
import { AppDialog } from "@/components/AppDialog";
import { AppOption } from "@/components/AppOption";
import { AppSelect } from "@/components/AppSelect";
import { ErrorBanner } from "@/components/ErrorBanner";
import { LineIcon } from "@/components/LineIcon";
import { useAction } from "@/hooks/use-action";
import { api, type TeamWithRole } from "@/lib/api";
import {
  matchingPreset,
  MCP_PERMISSIONS,
  MCP_PRESETS,
  type McpScope,
} from "@mokara/shared/agent-access";

const MOST_WORKSPACES = 20;

/** For agents that can't open a browser to sign in. */
export function TokenDialog({
  containers,
  onCreated,
  onClose,
}: {
  containers: TeamWithRole[];
  onCreated: (name: string, token: string) => void;
  onClose: () => void;
}) {
  const [name, setName] = useState("");
  const [days, setDays] = useState(30);
  const [scopes, setScopes] = useState<McpScope[]>(["mokara:read"]);
  const [picked, setPicked] = useState<string[]>([]);
  const [detailed, setDetailed] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const { act, busy, error } = useAction();
  const preset = matchingPreset(scopes);

  async function submit() {
    const trimmed = name.trim();
    const wrong = !trimmed
      ? "Name the agent."
      : picked.length === 0
        ? "Choose at least one workspace."
        : null;
    setProblem(wrong);
    if (wrong) return;
    const made = await act(
      () =>
        api.createMcpConnection({
          name: trimmed,
          workspace_ids: picked,
          expires_in_days: days,
          scopes,
        }),
      { fallback: "Couldn’t create the token. Look at your agents before you try again." }
    );
    if (made) onCreated(made.connection.name, made.token);
  }

  return (
    <AppDialog
      size="medium"
      title="Connect with a token"
      help="For agents that can’t open a browser to sign in."
      busy={busy}
      onSubmit={() => void submit()}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="app-button is-quiet" disabled={busy} onClick={onClose}>
            Cancel
          </button>
          <button className="app-button" disabled={busy}>
            {busy ? "Creating…" : "Create token"}
          </button>
        </>
      }
    >
      <fieldset disabled={busy}>
        <div className="app-dialog-pair">
          <label className="app-dialog-field">
            Agent name
            <input
              data-autofocus
              maxLength={TEXT.agentName}
              autoComplete="off"
              placeholder="Build server"
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
          </label>
          <label className="app-dialog-field">
            Access ends after
            <AppSelect value={days} onChange={(event) => setDays(Number(event.target.value))}>
              {TOKEN_DAYS.map((days) => (
                <option key={days} value={days}>
                  {days} days
                </option>
              ))}
            </AppSelect>
          </label>
        </div>
        <p className="app-dialog-field" id="agent-can">
          What it can do
        </p>
        <div role="radiogroup" aria-labelledby="agent-can">
          {MCP_PRESETS.map(({ id, title, description, scopes: included }) => (
            <AppOption
              key={id}
              name="agent-preset"
              title={title}
              note={description}
              checked={preset?.id === id}
              onPick={() => setScopes([...included])}
            />
          ))}
        </div>
        <button
          type="button"
          className="work-group"
          aria-expanded={detailed}
          onClick={() => setDetailed(!detailed)}
        >
          <LineIcon name="chevron" size={14} weight={2.2} />
          Choose each permission
        </button>
        {detailed && (
          <div className="agent-checks" role="group" aria-label="Permissions">
            {MCP_PERMISSIONS.map(({ scope, title, description }) => (
              <label key={scope}>
                <input
                  type="checkbox"
                  checked={scopes.includes(scope)}
                  // Everything else needs it.
                  disabled={scope === "mokara:read"}
                  onChange={(event) =>
                    setScopes((old) =>
                      event.target.checked ? [...old, scope] : old.filter((one) => one !== scope)
                    )
                  }
                />
                <span>
                  {title}
                  <small>{description}</small>
                </span>
              </label>
            ))}
          </div>
        )}
        <p className="app-dialog-field" id="agent-where">
          Workspaces
        </p>
        <div className="agent-checks" role="group" aria-labelledby="agent-where">
          {containers.map(({ id, name: workspace }) => (
            <label key={id}>
              <input
                type="checkbox"
                checked={picked.includes(id)}
                disabled={!picked.includes(id) && picked.length >= MOST_WORKSPACES}
                onChange={(event) =>
                  setPicked((old) =>
                    event.target.checked ? [...old, id] : old.filter((one) => one !== id)
                  )
                }
              />
              <span>{workspace}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <ErrorBanner className="mt-4" message={problem ?? error?.message} />
    </AppDialog>
  );
}
