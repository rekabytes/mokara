"use client";
import { useEffect, useMemo, useState } from "react";
import { useAtomValue, useSetAtom } from "jotai";
import { AnimatePresence } from "framer-motion";
import { api } from "@/lib/api";
import { ErrorBanner } from "@/components/ErrorBanner";
import type { UatFlowDetail, UatRunDetail } from "@/lib/uat";
import { ENVIRONMENT_LABELS, liveResource, runLabel, timeAgo } from "./uat-model";
import { StatusPill, TickIcon } from "./UatBits";
import { UatStepPanel, type StepView } from "./UatStepPanel";
import { UatIssueDrawer } from "./UatIssueDrawer";
import { UatShotViewer, type Shot } from "./UatShotViewer";

const POLL_MS = 3000;

export function UatFlowDetailCard({
  teamId,
  flowId,
  onEdit,
  onPrompt,
  onChanged,
}: {
  teamId: string;
  flowId: string;
  onEdit: (flow: UatFlowDetail) => void;
  onPrompt: (fromStep: number | null) => void;
  onChanged: () => void;
}) {
  const flowResource = useMemo(
    () => liveResource((signal) => api.uatFlow(teamId, flowId, signal)),
    [teamId, flowId]
  );
  const loadedFlow = useAtomValue(flowResource.view),
    refreshFlow = useSetAtom(flowResource.base);
  const flow = loadedFlow?.data?.flow ?? null;
  const [runId, setRunId] = useState<string | null>(null);
  const activeRunId = runId ?? flow?.runs[0]?.id ?? null;

  if (!loadedFlow)
    return (
      <section className="card uat-detail">
        <p className="uat-state uat-muted" role="status">
          Loading flow…
        </p>
      </section>
    );
  if (!flow)
    return (
      <section className="card uat-detail">
        <div className="uat-state">
          <ErrorBanner message={loadedFlow.error?.message} />
          <button type="button" className="btn-base btn-ghost" onClick={() => refreshFlow()}>
            Retry
          </button>
        </div>
      </section>
    );

  return (
    <section className="card uat-detail">
      <div className="uat-run-head">
        <div className="min-w-0">
          <h2>{flow.name}</h2>
          <div className="uat-meta">
            <span className="uat-mono">{flow.key}</span>
            <a href={flow.start_url} target="_blank" rel="noreferrer noopener">
              {flow.start_url}
            </a>
            <span>{ENVIRONMENT_LABELS[flow.website.environment]}</span>
            <span>
              {flow.steps.length} {flow.steps.length === 1 ? "step" : "steps"}
            </span>
            {flow.auto_file_issues && <span>Files GitHub issues automatically</span>}
          </div>
        </div>
        <div className="uat-actions">
          {flow.runs.length > 0 && (
            <select
              className="field uat-run-select"
              aria-label="Run"
              value={activeRunId ?? ""}
              onChange={(event) => setRunId(event.target.value)}
            >
              {flow.runs.map((run) => (
                <option key={run.id} value={run.id}>
                  Run #{run.number} · {runLabel(run)} · {timeAgo(run.started_at)}
                </option>
              ))}
            </select>
          )}
          <button
            type="button"
            className="btn-base btn-ghost btn-small"
            onClick={() => onEdit(flow)}
          >
            Edit
          </button>
          <button
            type="button"
            className="btn-base btn-primary btn-small"
            onClick={() => onPrompt(null)}
          >
            Copy run prompt
          </button>
        </div>
      </div>
      {activeRunId ? (
        <RunView
          key={activeRunId}
          teamId={teamId}
          runId={activeRunId}
          flow={flow}
          onPrompt={onPrompt}
          onRefresh={() => {
            refreshFlow();
            onChanged();
          }}
        />
      ) : (
        <StepsAndPanel flow={flow} run={null} onPrompt={onPrompt} onFileIssue={null} />
      )}
    </section>
  );
}

function RunView({
  teamId,
  runId,
  flow,
  onPrompt,
  onRefresh,
}: {
  teamId: string;
  runId: string;
  flow: UatFlowDetail;
  onPrompt: (fromStep: number | null) => void;
  onRefresh: () => void;
}) {
  const resource = useMemo(
    () => liveResource((signal) => api.uatRun(teamId, runId, signal)),
    [teamId, runId]
  );
  const loaded = useAtomValue(resource.view),
    refresh = useSetAtom(resource.base);
  const [issueFor, setIssueFor] = useState<number | null>(null);
  const run = loaded?.data?.run ?? null;
  const running = run?.status === "running";
  // The agent reports steps over MCP while this page is open. Poll the run
  // until it finishes so each step appears as soon as it is reported.
  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => refresh(), POLL_MS);
    return () => window.clearInterval(timer);
  }, [running, refresh]);

  if (!loaded)
    return (
      <p className="uat-state uat-muted" role="status">
        Loading run…
      </p>
    );
  if (!run)
    return (
      <div className="uat-state">
        <ErrorBanner message={loaded.error?.message} />
        <button type="button" className="btn-base btn-ghost" onClick={() => refresh()}>
          Retry
        </button>
      </div>
    );

  return (
    <>
      <RunStats run={run} />
      <StepsAndPanel
        flow={flow}
        run={run}
        teamId={teamId}
        onPrompt={onPrompt}
        onFileIssue={setIssueFor}
      />
      <AnimatePresence>
        {issueFor !== null && (
          <UatIssueDrawer
            key="issue"
            teamId={teamId}
            flow={flow}
            run={run}
            position={issueFor}
            onClose={() => setIssueFor(null)}
            onFiled={() => {
              setIssueFor(null);
              refresh();
              onRefresh();
            }}
          />
        )}
      </AnimatePresence>
    </>
  );
}

function RunStats({ run }: { run: UatRunDetail }) {
  return (
    <div className="uat-run-stats">
      <StatusPill status={run.status} label={runLabel(run)} />
      <span className="uat-muted">
        {run.passed} passed
        {run.failed ? ` · ${run.failed} failed` : ""}
        {run.blocked ? ` · ${run.blocked} blocked` : ""}
        {run.skipped ? ` · ${run.skipped} skipped` : ""} of {run.total}
        {run.from_step > 1 ? ` · from step ${run.from_step}` : ""}
      </span>
      <span className="uat-muted">
        {run.agent} · started {timeAgo(run.started_at)}
      </span>
      {run.summary && <p className="uat-run-summary">{run.summary}</p>}
    </div>
  );
}

function stepViews(flow: UatFlowDetail, run: UatRunDetail | null): StepView[] {
  const steps = run ? run.steps : flow.steps;
  const results = new Map(run?.results.map((result) => [result.position, result]));
  const nextUp =
    run?.status === "running"
      ? steps.find((step) => step.position >= run.from_step && !results.has(step.position))
          ?.position
      : undefined;
  return steps.map((step) => {
    const result = results.get(step.position) ?? null;
    let state: StepView["state"] = "pending";
    if (result) state = result.status;
    else if (!run) state = "pending";
    else if (step.position < run.from_step) state = "earlier";
    else if (step.position === nextUp) state = "running";
    else if (run.status !== "running") state = "unreached";
    return { ...step, result, state };
  });
}

function StepsAndPanel({
  flow,
  run,
  teamId,
  onPrompt,
  onFileIssue,
}: {
  flow: UatFlowDetail;
  run: UatRunDetail | null;
  teamId?: string;
  onPrompt: (fromStep: number | null) => void;
  onFileIssue: ((position: number) => void) | null;
}) {
  const views = stepViews(flow, run);
  const [picked, setPicked] = useState<number | null>(null);
  const auto =
    run?.failed_step ??
    views.find((view) => view.state === "running")?.position ??
    run?.from_step ??
    1;
  const current = views.find((view) => view.position === (picked ?? auto)) ?? views[0];
  const [viewing, setViewing] = useState<number | null>(null);
  const shots: Shot[] =
    run && teamId
      ? views.flatMap((view) =>
          view.result?.has_screenshot
            ? [
                {
                  position: view.position,
                  action: view.action,
                  status: view.result.status,
                  src: api.uatScreenshotUrl(teamId, run.id, view.position),
                  url: view.result.observed_url,
                  box: view.result.box,
                },
              ]
            : []
        )
      : [];
  const thumbs = new Map(shots.map((shot) => [shot.position, shot.src]));

  return (
    <div className="uat-body-grid">
      <nav className="uat-steps" aria-label="Steps">
        <p className="uat-eyebrow">Steps</p>
        {views.map((view) => (
          <button
            type="button"
            key={view.position}
            className="uat-step"
            data-state={view.state}
            aria-current={view.position === current?.position ? "step" : undefined}
            onClick={() => setPicked(view.position)}
          >
            <span className="uat-step-dot" data-state={view.state}>
              {view.state === "running" ? null : view.state === "passed" ? (
                <TickIcon />
              ) : (
                view.position
              )}
            </span>
            <span className="uat-step-text">
              {view.action}
              <small data-state={view.state}>{STEP_LABELS[view.state]}</small>
            </span>
            {thumbs.has(view.position) && (
              <span className="uat-step-thumb">
                <img src={thumbs.get(view.position)} alt="" loading="lazy" />
              </span>
            )}
          </button>
        ))}
      </nav>
      {current && (
        <UatStepPanel
          view={current}
          total={views.length}
          flow={flow}
          run={run}
          teamId={teamId ?? null}
          onPrompt={onPrompt}
          onFileIssue={onFileIssue}
          onOpenShot={setViewing}
        />
      )}
      {viewing !== null && (
        <UatShotViewer
          shots={shots}
          position={viewing}
          total={views.length}
          onMove={(position) => {
            setViewing(position);
            setPicked(position);
          }}
          onClose={() => setViewing(null)}
        />
      )}
    </div>
  );
}

export const STEP_LABELS: Record<StepView["state"], string> = {
  passed: "Passed",
  failed: "Failed",
  blocked: "Blocked",
  skipped: "Skipped",
  running: "Agent is on this step",
  pending: "Not run yet",
  unreached: "Not reached",
  earlier: "Not in this run",
};
