"use client";
import { timeAgo } from "@mokara/shared/format";
import { useCallback, useState, useSyncExternalStore } from "react";
import { AnimatePresence } from "framer-motion";
import { LineIcon } from "@/components/LineIcon";
import { MenuAction, MenuItem, PropertyMenu } from "@/components/PropertyMenu";
import { NotificationBell } from "@/components/NotificationBell";
import { ReadFailed } from "@/components/ReadFailed";
import { SidePanel } from "@/components/SidePanel";
import { useLive } from "@/hooks/use-live";
import { api } from "@/lib/api";
import type { UatFlowDetail, UatFlowSummary, UatRunDetail } from "@/lib/uat";
import { StepBars, StepMark } from "./UatBits";
import { UatIssueDialog } from "./UatIssueDialog";
import { UatShotViewer, type Shot } from "./UatShotViewer";
import { UatStepPanel } from "./UatStepPanel";
import {
  ENVIRONMENT_LABELS,
  firstStep,
  isQuiet,
  runTitle,
  stepViews,
  STEP_WORDS,
  type StepView,
} from "./uat-model";

const POLL_MS = 3000;

/** The same width at which work.css lays the panel over the list. */
const WIDE = "(min-width: 1101px)";
function onWide(changed: () => void) {
  const query = window.matchMedia(WIDE);
  query.addEventListener("change", changed);
  return () => query.removeEventListener("change", changed);
}

export function UatTest({
  teamId,
  summary,
  onBack,
  onEdit,
  onRun,
  onChanged,
}: {
  teamId: string;
  summary: UatFlowSummary;
  onBack: () => void;
  onEdit: (flow: UatFlowDetail) => void;
  onRun: (fromStep: number) => void;
  onChanged: () => void;
}) {
  const { id } = summary;
  const newest = summary.latest_run;
  const detail = useLive(
    useCallback((signal) => api.uatFlow(teamId, id, signal), [teamId, id]),
    { version: `${summary.updated_at}:${newest?.id}:${newest?.status}` }
  );
  const flow = detail.data?.flow ?? null;
  /** Null follows the newest run. */
  const [runId, setRunId] = useState<string | null>(null);
  const shownId = runId ?? flow?.runs[0]?.id ?? null;
  const [live, setLive] = useState(false);
  const read = useLive(
    useCallback(
      async (signal) => (shownId ? (await api.uatRun(teamId, shownId, signal)).run : null),
      [teamId, shownId]
    ),
    { every: live ? POLL_MS : null }
  );
  const run = read.data;
  const running = run?.status === "running";
  if (running !== live) setLive(running);

  const wide = useSyncExternalStore(
    onWide,
    () => window.matchMedia(WIDE).matches,
    () => false
  );
  /** Undefined until someone picks a step or closes the panel. */
  const [picked, setPicked] = useState<number | null | undefined>(undefined);
  const [viewing, setViewing] = useState(false);
  const [filing, setFiling] = useState(false);
  const views = flow ? stepViews(flow, run, shownId !== null && !run) : [];
  const step = picked === undefined ? (wide ? firstStep(run, views) : null) : picked;
  const view = views.find((item) => item.position === step) ?? null;
  const closePanel = useCallback(() => setPicked(null), []);

  const shots: Shot[] = run
    ? views.flatMap(({ position, action, result }) =>
        result?.has_screenshot
          ? [
              {
                position,
                action,
                status: result.status,
                src: api.uatScreenshotUrl(teamId, run.id, position),
                url: result.observed_url,
                box: result.box,
              },
            ]
          : []
      )
    : [];
  const shot = shots.find((item) => item.position === step) ?? null;

  return (
    <>
      <section className="work-list" aria-label={summary.name}>
        <div className="work-head">
          <header className="page-header">
            <button type="button" className="uat-back" autoFocus onClick={onBack}>
              <LineIcon name="back" weight={2.2} />
              All tests
            </button>
            <NotificationBell />
          </header>
        </div>
        <div className="work-scroll">
          <div className="uat-title">
            <h1>{summary.name}</h1>
            <PropertyMenu
              look="icon"
              label="Test actions"
              value={<LineIcon name="dots" size={20} weight={2.6} />}
            >
              {flow && (
                <MenuAction onClick={() => onEdit(flow)}>
                  <LineIcon name="pencil" />
                  Edit test
                </MenuAction>
              )}
              <MenuAction
                onClick={() => window.open(summary.start_url, "_blank", "noopener,noreferrer")}
              >
                <LineIcon name="external" />
                Open the page
              </MenuAction>
            </PropertyMenu>
          </div>
          <p className="uat-about">
            <span className="uat-key">{summary.key}</span>
            <a href={summary.start_url} target="_blank" rel="noreferrer noopener">
              {summary.start_url.replace(/^https?:\/\//, "")}
            </a>
            {flow && <span>{ENVIRONMENT_LABELS[flow.website.environment]}</span>}
          </p>
          {detail.error && <ReadFailed message={detail.error.message} onRetry={detail.refresh} />}
          {!flow
            ? !detail.error && (
                <p className="work-none work-wait" role="status">
                  Loading this test…
                </p>
              )
            : null}
          {flow && (
            <>
              <div className="uat-runs">
                {shownId && (
                  <RunMenu
                    flow={flow}
                    shownId={shownId}
                    onPick={(next) => {
                      setRunId(next);
                      // A panel someone closed stays closed.
                      setPicked((old) => (old === null ? null : undefined));
                    }}
                  />
                )}
                {(!running || isQuiet(run)) && (
                  <button type="button" className="app-button" onClick={() => onRun(1)}>
                    {shownId ? "Run again" : "Run this test"}
                  </button>
                )}
              </div>
              {read.error && <ReadFailed message={read.error.message} onRetry={read.refresh} />}
              {run && <RunBox run={run} views={views} />}
              <ol className="uat-steps" aria-label="Steps">
                {views.map((item) => (
                  <StepRow
                    key={item.position}
                    view={item}
                    open={item.position === step}
                    thumb={shots.find((entry) => entry.position === item.position)?.src}
                    onOpen={() => setPicked(item.position)}
                  />
                ))}
              </ol>
            </>
          )}
        </div>
      </section>

      <SidePanel wide>
        {flow && view && (
          <UatStepPanel
            view={view}
            total={views.length}
            flow={flow}
            run={run}
            shot={shot}
            onStep={setPicked}
            onRun={onRun}
            onFileIssue={() => setFiling(true)}
            onOpenShot={() => setViewing(true)}
            onClose={closePanel}
          />
        )}
      </SidePanel>
      <AnimatePresence>
        {viewing && shot && (
          <UatShotViewer
            key="viewer"
            shots={shots}
            shot={shot}
            total={views.length}
            onMove={setPicked}
            onClose={() => setViewing(false)}
          />
        )}
        {filing && flow && run && view && (
          <UatIssueDialog
            key="issue"
            teamId={teamId}
            flow={flow}
            run={run}
            view={view}
            onClose={() => setFiling(false)}
            onFiled={() => {
              setFiling(false);
              read.refresh();
              detail.refresh();
              onChanged();
            }}
          />
        )}
      </AnimatePresence>
    </>
  );
}

function RunMenu({
  flow,
  shownId,
  onPick,
}: {
  flow: UatFlowDetail;
  shownId: string;
  onPick: (id: string | null) => void;
}) {
  const shown = flow.runs.find((run) => run.id === shownId);
  if (!shown) return null;
  return (
    <PropertyMenu
      look="row"
      size="wide"
      label="Run"
      value={
        <>
          <span>
            Run {shown.number} <em>{timeAgo(shown.started_at)}</em>
          </span>
          <LineIcon name="chevron" size={14} weight={2.2} />
        </>
      }
    >
      {flow.runs.map((run, index) => (
        <MenuItem
          key={run.id}
          selected={run.id === shownId}
          icon={<StepMark state={run.status} />}
          note={timeAgo(run.started_at)}
          onClick={() => onPick(index === 0 ? null : run.id)}
        >
          Run {run.number}
        </MenuItem>
      ))}
    </PropertyMenu>
  );
}

function RunBox({ run, views }: { run: UatRunDetail; views: StepView[] }) {
  const running = run.status === "running";
  return (
    <div className="uat-box" data-state={run.status}>
      <strong role="status">{runTitle(run)}</strong>
      {(running || run.summary) && (
        <p>
          {!running
            ? run.summary
            : isQuiet(run)
              ? `${run.agent} hasn’t reported for a while. If it stopped, run the test again.`
              : `${run.agent} is testing now. Results show up here by themselves.`}
        </p>
      )}
      <StepBars states={views.map((view) => view.state)} />
      {!running && (
        <small>
          Tested by {run.agent}
          {run.from_step > 1 && `, starting at step ${run.from_step}`}
        </small>
      )}
    </div>
  );
}

function StepRow({
  view,
  open,
  thumb,
  onOpen,
}: {
  view: StepView;
  open: boolean;
  thumb?: string;
  onOpen: () => void;
}) {
  return (
    <li>
      <button
        type="button"
        className="uat-step"
        data-state={view.state}
        aria-current={open ? "step" : undefined}
        onClick={onOpen}
      >
        <StepMark state={view.state} number={view.position} />
        <span>
          <b>{view.action}</b>
          <small className="uat-result" data-state={view.state}>
            {STEP_WORDS[view.state]}
          </small>
        </span>
        {thumb && (
          <span className="uat-thumb">
            <img src={thumb} alt="" loading="lazy" />
          </span>
        )}
      </button>
    </li>
  );
}
