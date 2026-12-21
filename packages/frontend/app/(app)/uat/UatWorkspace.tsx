"use client";
import { useEffect, useMemo, useState } from "react";
import { useAtomValue, useSetAtom } from "jotai";
import { AnimatePresence } from "framer-motion";
import { api } from "@/lib/api";
import { ErrorBanner } from "@/components/ErrorBanner";
import type { UatAgentCheck, UatFlowDetail, UatWebsite } from "@/lib/uat";
import { liveResource, timeAgo, type UatFilter } from "./uat-model";
import { UatFlowList } from "./UatFlowList";
import { UatFlowDetailCard } from "./UatFlowDetail";
import { UatFlowEditor } from "./UatFlowEditor";
import { UatWebsiteDialog } from "./UatWebsiteDialog";
import { UatConnectDialog } from "./UatConnectDialog";
import { UatPromptDialog } from "./UatPromptDialog";
import { PlusIcon } from "./UatBits";

type Dialog =
  | { kind: "connect" }
  | { kind: "flow"; flow: UatFlowDetail | null; websiteId: string | null }
  | { kind: "website"; website: UatWebsite }
  | {
      kind: "prompt";
      flowId: string;
      flowKey: string;
      fromStep: number | null;
      saved: string | null;
      sinceRunId: string | null;
    };

const POLL_MS = 4000;

export function UatWorkspace({
  teamId,
  name,
  endpoint,
  skillUrl,
}: {
  teamId: string;
  name: string;
  endpoint: string | null;
  skillUrl: string | null;
}) {
  const resource = useMemo(
    () => liveResource((signal) => api.uatOverview(teamId, signal)),
    [teamId]
  );
  const loaded = useAtomValue(resource.view),
    refresh = useSetAtom(resource.base);
  const [selectedId, setSelectedId] = useState<string | null>(null),
    [query, setQuery] = useState(""),
    [filter, setFilter] = useState<UatFilter>("all"),
    [dialog, setDialog] = useState<Dialog | null>(null);

  const overview = loaded?.data ?? null;
  const running = overview?.flows.some((flow) => flow.latest_run?.status === "running") ?? false;
  const waiting = dialog?.kind === "prompt" || dialog?.kind === "connect";
  // Agents report runs over MCP and there is no push channel for UAT yet, so
  // poll the server while a run is in progress or the user waits for one.
  useEffect(() => {
    if (!running && !waiting) return;
    const timer = window.setInterval(() => refresh(), POLL_MS);
    return () => window.clearInterval(timer);
  }, [running, waiting, refresh]);

  if (!loaded) return <p role="status">Loading website tests…</p>;
  if (!overview)
    return (
      <>
        <ErrorBanner message={loaded.error?.message} className="mt-6" />
        <button type="button" className="btn-base btn-ghost mt-3" onClick={() => refresh()}>
          Retry
        </button>
      </>
    );

  const flows = overview.flows;
  const selected = flows.find((flow) => flow.id === selectedId) ?? flows[0] ?? null;
  const promptFlow =
    dialog?.kind === "prompt" ? flows.find((flow) => flow.id === dialog.flowId) : undefined;

  return (
    <main className="uat">
      <div className="uat-intro">
        <div>
          <p className="uat-muted">{name}</p>
          <h1>Website testing</h1>
          <p className="uat-muted">
            Your agent runs each test in its own browser. Results, screenshots and issues land here.
          </p>
        </div>
        <div className="uat-intro-side">
          <div className="uat-actions">
            <button
              type="button"
              className="btn-base btn-ghost"
              onClick={() => setDialog({ kind: "connect" })}
            >
              Connect an agent
            </button>
            <button
              type="button"
              className="btn-base btn-primary"
              onClick={() => setDialog({ kind: "flow", flow: null, websiteId: null })}
            >
              <PlusIcon />
              New test flow
            </button>
          </div>
          {overview.agent_checks.length > 0 && (
            <AgentChips
              checks={overview.agent_checks}
              onOpen={() => setDialog({ kind: "connect" })}
            />
          )}
        </div>
      </div>
      <ErrorBanner message={loaded.error?.message} className="mb-4" />

      {overview.websites.length === 0 ? (
        <section className="card uat-empty">
          <div className="uat-state">
            <span className="uat-state-icon" aria-hidden="true">
              <PlusIcon />
            </span>
            <h2>Add your first website</h2>
            <p className="uat-muted">
              Save a website and write a flow as steps a teammate could follow. Then paste the run
              prompt into your agent.
            </p>
            <button
              type="button"
              className="btn-base btn-primary"
              onClick={() => setDialog({ kind: "flow", flow: null, websiteId: null })}
            >
              New test flow
            </button>
          </div>
        </section>
      ) : (
        <div className="uat-shell">
          <UatFlowList
            websites={overview.websites}
            flows={flows}
            selectedId={selected?.id ?? null}
            query={query}
            filter={filter}
            onQuery={setQuery}
            onFilter={setFilter}
            onSelect={setSelectedId}
            onAddFlow={(websiteId) => setDialog({ kind: "flow", flow: null, websiteId })}
            onEditWebsite={(website) => setDialog({ kind: "website", website })}
          />
          {selected ? (
            <UatFlowDetailCard
              key={`${selected.id}:${selected.updated_at}:${selected.latest_run?.id ?? "none"}`}
              teamId={teamId}
              flowId={selected.id}
              onEdit={(flow) => setDialog({ kind: "flow", flow, websiteId: flow.website_id })}
              onPrompt={(fromStep) =>
                setDialog({
                  kind: "prompt",
                  flowId: selected.id,
                  flowKey: selected.key,
                  fromStep,
                  saved: null,
                  sinceRunId: selected.latest_run?.id ?? null,
                })
              }
              onChanged={() => refresh()}
            />
          ) : (
            <section className="card uat-detail">
              <div className="uat-state">
                <h2>No test flows yet</h2>
                <p className="uat-muted">
                  Add a flow to one of your websites to give your agent something to run.
                </p>
              </div>
            </section>
          )}
        </div>
      )}

      <AnimatePresence>
        {dialog?.kind === "connect" && (
          <UatConnectDialog
            key="connect"
            endpoint={endpoint}
            skillUrl={skillUrl}
            checks={overview.agent_checks}
            onClose={() => setDialog(null)}
          />
        )}
        {dialog?.kind === "flow" && (
          <UatFlowEditor
            key="flow"
            teamId={teamId}
            websites={overview.websites}
            flow={dialog.flow}
            websiteId={dialog.websiteId}
            onClose={() => setDialog(null)}
            onSaved={(saved, created) => {
              refresh();
              setSelectedId(saved.id);
              setDialog(
                created
                  ? {
                      kind: "prompt",
                      flowId: saved.id,
                      flowKey: saved.key,
                      fromStep: null,
                      saved: `${saved.key} saved`,
                      sinceRunId: null,
                    }
                  : null
              );
            }}
            onDeleted={() => {
              setSelectedId(null);
              setDialog(null);
              refresh();
            }}
          />
        )}
        {dialog?.kind === "website" && (
          <UatWebsiteDialog
            key="website"
            teamId={teamId}
            website={dialog.website}
            flowCount={flows.filter((flow) => flow.website_id === dialog.website.id).length}
            onClose={() => setDialog(null)}
            onSaved={() => {
              setDialog(null);
              refresh();
            }}
          />
        )}
        {dialog?.kind === "prompt" && (
          <UatPromptDialog
            key="prompt"
            flowKey={dialog.flowKey}
            fromStep={dialog.fromStep}
            saved={dialog.saved}
            started={
              promptFlow?.latest_run && promptFlow.latest_run.id !== dialog.sinceRunId
                ? promptFlow.latest_run
                : null
            }
            onView={() => {
              setSelectedId(dialog.flowId);
              setDialog(null);
            }}
            onClose={() => setDialog(null)}
          />
        )}
      </AnimatePresence>
    </main>
  );
}

function AgentChips({ checks, onOpen }: { checks: UatAgentCheck[]; onOpen: () => void }) {
  return (
    <div className="uat-chips" aria-label="Connected agents">
      {checks.map((check) => (
        <button
          type="button"
          key={check.connection_id}
          className="uat-chip"
          onClick={onOpen}
          title={`Last browser check ${timeAgo(check.checked_at)}${check.detail ? `: ${check.detail}` : ""}`}
        >
          <span className="uat-chip-logo" aria-hidden="true">
            {check.agent.trim().slice(0, 2)}
          </span>
          {check.mine ? (check.connection_name ?? check.agent) : `${check.agent} · teammate`}
          <span className="uat-chip-status" data-ready={check.ready}>
            {check.ready ? "Ready" : "Needs browser check"}
          </span>
        </button>
      ))}
    </div>
  );
}
