"use client";
import Image from "next/image";
import { LineIcon } from "@/components/LineIcon";
import { PanelContent } from "@/components/SidePanel";
import type { UatFlowDetail, UatRunDetail, UatStepResult, UatStepStatus } from "@/lib/uat";
import type { Shot } from "./UatShotViewer";
import { diffWords, logLevel, STEP_WORDS, type DiffPart, type StepView } from "./uat-model";

const ISSUE_ERRORS: Record<string, string> = {
  github_repository_forbidden: "You no longer have access to that repository. Pick another one.",
  github_repository_unavailable: "That repository is no longer available. Pick another one.",
  github_reauthorization_required: "Reconnect GitHub in Settings, then try again.",
  github_connection_required: "Connect GitHub in Settings, then try again.",
};

/** Each step starts at its top. Runs when the title mounts. */
const toTop = (node: HTMLElement | null) =>
  node?.closest(".work-detail-body")?.scrollTo({ top: 0 });

export function UatStepPanel({
  view,
  total,
  flow,
  run,
  shot,
  onStep,
  onRun,
  onFileIssue,
  onOpenShot,
  onClose,
}: {
  view: StepView;
  total: number;
  flow: UatFlowDetail;
  run: UatRunDetail | null;
  shot: Shot | null;
  onStep: (position: number) => void;
  onRun: (fromStep: number) => void;
  onFileIssue: () => void;
  onOpenShot: () => void;
  onClose: () => void;
}) {
  const { position, result, state } = view;
  const problem = state === "failed" || state === "blocked";
  const issue = result?.issue ?? null;
  // An edited test may no longer have this step to start from.
  const canRun =
    run?.status !== "running" &&
    (result !== null || state === "unreached") &&
    position <= flow.steps.length;
  const canFile = problem && (!issue || issue.status === "failed");
  return (
    <PanelContent
      label="Step"
      onClose={onClose}
      top={
        <div className="work-detail-top">
          <span className="uat-place">
            Step {position} of {total}
          </span>
          <button
            type="button"
            className="app-icon-button"
            aria-label="Previous step"
            disabled={position <= 1}
            onClick={() => onStep(position - 1)}
          >
            <LineIcon name="back" size={17} weight={2.2} />
          </button>
          <button
            type="button"
            className="app-icon-button"
            aria-label="Next step"
            disabled={position >= total}
            onClick={() => onStep(position + 1)}
          >
            <LineIcon name="forward" size={17} weight={2.2} />
          </button>
          <button type="button" className="app-icon-button" aria-label="Close" onClick={onClose}>
            <LineIcon name="close" size={18} weight={2} />
          </button>
        </div>
      }
    >
      <h2 key={position} ref={toTop}>
        {view.action}
      </h2>
      <p className="uat-state uat-result" data-state={state}>
        {STEP_WORDS[state]}
      </p>
      {(canFile || canRun) && (
        <div className="work-buttons">
          {canFile && (
            <button type="button" className="app-button" onClick={onFileIssue}>
              File GitHub issue
            </button>
          )}
          {canRun && (
            <button type="button" className="app-button is-quiet" onClick={() => onRun(position)}>
              {result ? "Run again from here" : "Run from here"}
            </button>
          )}
        </div>
      )}
      {issue && <IssueNotice issue={issue} />}
      <Outcome view={view} />
      {!result && <Waiting view={view} run={run} />}
      {shot ? (
        <Screenshot key={shot.src} shot={shot} onOpen={onOpenShot} />
      ) : (
        result?.observed_url && (
          <p className="uat-page">
            Page:{" "}
            <a href={result.observed_url} target="_blank" rel="noreferrer noopener">
              {result.observed_url}
            </a>
          </p>
        )
      )}
      {result && result.log.length > 0 && (
        <section>
          <h3>Browser errors and requests</h3>
          <pre className="uat-log">
            {result.log.map((line, index) => (
              <span key={index} data-level={logLevel(line)}>
                {line}
                {"\n"}
              </span>
            ))}
          </pre>
        </section>
      )}
    </PanelContent>
  );
}

const NOTE_TITLES: Record<UatStepStatus, string> = {
  passed: "What happened",
  failed: "What happened",
  blocked: "Why the agent stopped",
  skipped: "Why it was skipped",
};

function Outcome({ view: { expected, result } }: { view: StepView }) {
  const note = result?.note;
  if (!expected && !note) return null;
  // Only a failure has a difference worth pointing at.
  const [wanted, got] =
    result?.status === "failed" && expected && note ? diffWords(expected, note) : [null, null];
  return (
    <dl className="uat-outcome" data-single={!expected || !note || undefined}>
      {expected && (
        <div>
          <dt>Expected</dt>
          <dd>{wanted ? <Words parts={wanted} /> : expected}</dd>
        </div>
      )}
      {result && note && (
        <div data-got="">
          <dt>{NOTE_TITLES[result.status]}</dt>
          <dd>{got ? <Words parts={got} /> : note}</dd>
        </div>
      )}
    </dl>
  );
}

/** Neighbouring changed words share one highlight. */
function Words({ parts }: { parts: DiffPart[] }) {
  const joined: DiffPart[] = [];
  parts.forEach((part, index) => {
    const last = joined.at(-1);
    const changed =
      part.changed || (!part.text.trim() && !!last?.changed && !!parts[index + 1]?.changed);
    if (last && last.changed === changed) last.text += part.text;
    else joined.push({ text: part.text, changed });
  });
  return joined.map((part, index) =>
    part.changed ? <mark key={index}>{part.text}</mark> : <span key={index}>{part.text}</span>
  );
}

function IssueNotice({ issue }: { issue: NonNullable<UatStepResult["issue"]> }) {
  if (issue.status === "failed")
    return (
      <p className="uat-issue" data-bad="">
        The GitHub issue wasn’t filed. {(issue.error && ISSUE_ERRORS[issue.error]) ?? "Try again."}
      </p>
    );
  return (
    <p className="uat-issue">
      <Image src="/auth/github.svg" width={16} height={16} alt="" />
      {issue.status === "filing" ? (
        "Filing the GitHub issue…"
      ) : (
        <span>
          {issue.status === "commented" ? "Added to issue " : "Filed as issue "}
          {issue.url ? (
            <a href={issue.url} target="_blank" rel="noreferrer noopener">
              #{issue.number}
            </a>
          ) : (
            `#${issue.number}`
          )}
        </span>
      )}
    </p>
  );
}

function Waiting({ view, run }: { view: StepView; run: UatRunDetail | null }) {
  const text: Partial<Record<StepView["state"], string>> = {
    running: "The result and screenshot show up here when the agent reports them.",
    waiting: "This step runs after the ones before it.",
    unreached: run?.failed_step
      ? `The run stopped at step ${run.failed_step}, before this one.`
      : "The run stopped before this step.",
    earlier: `This run started at step ${run?.from_step}.`,
    untried: "Your agent hasn’t tried this step yet.",
  };
  return <p className="uat-waiting">{text[view.state]}</p>;
}

function Screenshot({ shot, onOpen }: { shot: Shot; onOpen: () => void }) {
  return (
    <button
      type="button"
      className="uat-shot"
      aria-label="Open the screenshot at full size"
      onClick={onOpen}
    >
      <span className="uat-address">
        <span>{shot.url?.replace(/^https?:\/\//, "") ?? "Screenshot"}</span>
        <em>
          <LineIcon name="expand" size={14} weight={2} />
          Full size
        </em>
      </span>
      <ShotPicture shot={shot} />
    </button>
  );
}

/** The picture with the agent's outline around what it checked. The outline is
 * in fractions of the image. */
export function ShotPicture({
  shot,
  width,
  onSize,
}: {
  shot: Shot;
  width?: number;
  onSize?: (size: { width: number; height: number }) => void;
}) {
  const { box } = shot;
  return (
    <span className="uat-picture" style={{ width }}>
      <img
        src={shot.src}
        alt={`Screenshot of step ${shot.position}: ${shot.action}`}
        onLoad={({ currentTarget: image }) =>
          onSize?.({ width: image.naturalWidth, height: image.naturalHeight })
        }
      />
      {box && (
        <i
          data-state={shot.status}
          aria-hidden="true"
          style={{
            left: `${box.x * 100}%`,
            top: `${box.y * 100}%`,
            width: `${box.width * 100}%`,
            height: `${box.height * 100}%`,
          }}
        />
      )}
    </span>
  );
}
