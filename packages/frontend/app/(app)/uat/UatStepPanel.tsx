"use client";
import { useState } from "react";
import { api } from "@/lib/api";
import type { UatFlowDetail, UatRunDetail, UatStepResult, UatStepStatus } from "@/lib/uat";
import { diffWords, type DiffPart } from "./uat-model";
import { StatusPill } from "./UatBits";

export type StepView = {
  position: number;
  action: string;
  expected: string;
  result: UatStepResult | null;
  state: UatStepStatus | "running" | "pending" | "unreached" | "earlier";
};

const ISSUE_ERRORS: Record<string, string> = {
  github_repository_forbidden: "You no longer have access to that repository. Pick another one.",
  github_repository_unavailable: "That repository is no longer available. Pick another one.",
  github_reauthorization_required: "Reconnect GitHub in Settings, then try again.",
  github_connection_required: "Connect GitHub in Settings, then try again.",
};

export function UatStepPanel({
  view,
  total,
  flow,
  run,
  teamId,
  onPrompt,
  onFileIssue,
  onOpenShot,
}: {
  view: StepView;
  total: number;
  flow: UatFlowDetail;
  run: UatRunDetail | null;
  teamId: string | null;
  onPrompt: (fromStep: number | null) => void;
  onFileIssue: ((position: number) => void) | null;
  onOpenShot: (position: number) => void;
}) {
  const result = view.result;
  const problem = result?.status === "failed" || result?.status === "blocked";
  const issue = result?.issue ?? null;
  const canFile = problem && onFileIssue && (!issue || issue.status === "failed");

  return (
    <div className="uat-panel">
      <div className="uat-panel-head">
        <div className="min-w-0">
          <p className="uat-eyebrow">
            Step {view.position} of {total}
          </p>
          <h2>{view.action}</h2>
          {result && <StatusPill status={result.status} label={STATUS_LABELS[result.status]} />}
        </div>
        <div className="uat-actions">
          <button
            type="button"
            className="btn-base btn-ghost btn-small"
            onClick={() => onPrompt(view.position)}
          >
            Re-run from here
          </button>
          {canFile && (
            <button
              type="button"
              className="btn-base btn-primary btn-small"
              onClick={() => onFileIssue(view.position)}
            >
              {flow.open_issue ? "Report to GitHub" : "File GitHub issue"}
            </button>
          )}
        </div>
      </div>

      {issue && <IssueNotice issue={issue} />}

      {result ? (
        <div className="uat-evidence">
          <Outcome view={view} result={result} />
          {result.has_screenshot && run && teamId && (
            <Stage
              key={view.position}
              src={api.uatScreenshotUrl(teamId, run.id, view.position)}
              url={result.observed_url}
              box={result.box}
              tone={result.status}
              alt={`Screenshot of step ${view.position}: ${view.action}`}
              onOpen={() => onOpenShot(view.position)}
            />
          )}
        </div>
      ) : (
        <Waiting view={view} hasRun={run !== null} onPrompt={() => onPrompt(null)} />
      )}
      {result && !result.has_screenshot && result.observed_url && (
        <p className="uat-muted">
          Page:{" "}
          <a
            className="uat-mono"
            href={result.observed_url}
            target="_blank"
            rel="noreferrer noopener"
          >
            {result.observed_url}
          </a>
        </p>
      )}

      {result && result.log.length > 0 && (
        <section>
          <p className="uat-eyebrow">Console and network</p>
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
    </div>
  );
}

const STATUS_LABELS: Record<UatStepStatus, string> = {
  passed: "Passed",
  failed: "Failed",
  blocked: "Blocked",
  skipped: "Skipped",
};

function logLevel(line: string) {
  if (/\b(error|exception|uncaught|failed)\b|\s5\d\d\b/i.test(line)) return "error";
  if (/\b(warn|warning)\b|\s4\d\d\b/i.test(line)) return "warn";
  return "info";
}

function Outcome({ view, result }: { view: StepView; result: UatStepResult }) {
  if (result.status === "failed" && view.expected && result.note) {
    const [expected, observed] = diffWords(view.expected, result.note);
    return (
      <div className="uat-compare">
        <div className="uat-compare-box" data-kind="expected">
          <p className="uat-compare-label">Expected</p>
          <p>
            <Diff parts={expected} kind="add" />
          </p>
        </div>
        <div className="uat-compare-box" data-kind="failed">
          <p className="uat-compare-label">Observed</p>
          <p>
            <Diff parts={observed} kind="del" />
          </p>
        </div>
      </div>
    );
  }
  return (
    <div className="uat-compare" data-single={!view.expected || !result.note}>
      {view.expected && (
        <div className="uat-compare-box" data-kind="expected">
          <p className="uat-compare-label">Expected</p>
          <p>{view.expected}</p>
        </div>
      )}
      {result.note && (
        <div className="uat-compare-box" data-kind={result.status}>
          <p className="uat-compare-label">
            {result.status === "blocked"
              ? "Why the agent stopped"
              : result.status === "failed"
                ? "Observed"
                : "Agent note"}
          </p>
          <p>{result.note}</p>
        </div>
      )}
    </div>
  );
}

function Diff({ parts, kind }: { parts: DiffPart[]; kind: "add" | "del" }) {
  return parts.map((part, index) =>
    part.changed ? (
      <mark key={index} data-kind={kind}>
        {part.text}
      </mark>
    ) : (
      <span key={index}>{part.text}</span>
    )
  );
}

function IssueNotice({ issue }: { issue: NonNullable<UatStepResult["issue"]> }) {
  if (issue.status === "filing") return <p className="uat-notice">Filing the GitHub issue…</p>;
  if (issue.status === "failed")
    return (
      <p className="uat-notice" data-tone="danger">
        The GitHub issue could not be filed.{" "}
        {(issue.error && ISSUE_ERRORS[issue.error]) ?? "Try again from this step."}
      </p>
    );
  return (
    <p className="uat-notice">
      {issue.status === "commented" ? "Added to GitHub issue" : "Filed GitHub issue"}{" "}
      {issue.url ? (
        <a href={issue.url} target="_blank" rel="noreferrer noopener">
          #{issue.number}
        </a>
      ) : (
        `#${issue.number}`
      )}
    </p>
  );
}

function Waiting({
  view,
  hasRun,
  onPrompt,
}: {
  view: StepView;
  hasRun: boolean;
  onPrompt: () => void;
}) {
  const copy =
    view.state === "running"
      ? {
          title: "The agent is on this step",
          body: "The result appears here as soon as it reports.",
        }
      : view.state === "unreached"
        ? { title: "Not reached", body: "The run stopped before this step." }
        : view.state === "earlier"
          ? { title: "Not in this run", body: "This run started from a later step." }
          : hasRun
            ? { title: "Waiting for the agent", body: "This step runs after the earlier ones." }
            : { title: "Not run yet", body: "Copy the run prompt and paste it into your agent." };
  return (
    <div className="uat-state-box">
      <h3>{copy.title}</h3>
      <p className="uat-muted">{copy.body}</p>
      {!hasRun && (
        <button type="button" className="btn-base btn-primary btn-small" onClick={onPrompt}>
          Copy run prompt
        </button>
      )}
      {view.expected && (
        <p className="uat-muted">
          <b>Expect:</b> {view.expected}
        </p>
      )}
    </div>
  );
}

function Stage({
  src,
  url,
  box,
  tone,
  alt,
  onOpen,
}: {
  src: string;
  url: string | null;
  box: UatStepResult["box"];
  tone: UatStepStatus;
  alt: string;
  onOpen: () => void;
}) {
  const [natural, setNatural] = useState<{ w: number; h: number } | null>(null);
  return (
    <figure className="uat-stage">
      <figcaption className="uat-stage-bar">
        <span className="uat-stage-url">{url ?? "Screenshot"}</span>
        <span className="uat-stage-tools">
          {natural && (
            <span className="uat-stage-size">
              {natural.w} × {natural.h}
            </span>
          )}
          <button type="button" className="btn-base btn-ghost btn-small" onClick={onOpen}>
            View full size
          </button>
        </span>
      </figcaption>
      <div className="uat-stage-canvas">
        <button
          type="button"
          className="uat-stage-shot"
          aria-label="View the screenshot at full size"
          onClick={onOpen}
          // Never wider than the real image, so the preview is never upscaled.
          style={natural ? { maxWidth: natural.w } : undefined}
        >
          <img
            src={src}
            alt={alt}
            onLoad={(event) =>
              setNatural({
                w: event.currentTarget.naturalWidth,
                h: event.currentTarget.naturalHeight,
              })
            }
          />
          <ShotOutline box={box} tone={tone} />
        </button>
      </div>
    </figure>
  );
}

/** The agent's outline around the element it checked, in fractions of the image. */
export function ShotOutline({ box, tone }: { box: UatStepResult["box"]; tone: UatStepStatus }) {
  if (!box) return null;
  return (
    <span
      className="uat-outline"
      data-tone={tone}
      aria-hidden="true"
      style={{
        left: `${box.x * 100}%`,
        top: `${box.y * 100}%`,
        width: `${box.width * 100}%`,
        height: `${box.height * 100}%`,
      }}
    />
  );
}
