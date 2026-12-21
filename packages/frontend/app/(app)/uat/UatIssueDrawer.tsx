"use client";
import { useMemo, useState } from "react";
import { useAtomValue } from "jotai";
import Link from "next/link";
import { api } from "@/lib/api";
import { ErrorBanner } from "@/components/ErrorBanner";
import { useAsyncError } from "@/hooks/useAsyncError";
import type { UatFlowDetail, UatRunDetail } from "@/lib/uat";
import { liveResource } from "./uat-model";
import { UatDialog } from "./UatDialog";

/** Review drawer for filing a failed or blocked step on GitHub. */
export function UatIssueDrawer({
  teamId,
  flow,
  run,
  position,
  onClose,
  onFiled,
}: {
  teamId: string;
  flow: UatFlowDetail;
  run: UatRunDetail;
  position: number;
  onClose: () => void;
  onFiled: () => void;
}) {
  const resource = useMemo(() => liveResource((signal) => api.getGitHubIntegration(signal)), []);
  const github = useAtomValue(resource.view);
  const repositories =
    github?.data?.connection?.repositories.filter((repo) => repo.enabled && repo.available) ?? [];
  const [picked, setPicked] = useState<string | null>(null);
  const repositoryId =
    picked ??
    repositories.find((repo) => repo.id === flow.github_repository_id)?.id ??
    repositories[0]?.id ??
    null;
  const canComment = Boolean(flow.open_issue) && repositoryId === flow.github_repository_id;
  const [modeChoice, setModeChoice] = useState<"new" | "comment" | null>(null);
  const mode = canComment ? (modeChoice ?? "comment") : "new";
  const [busy, setBusy] = useState(false);
  const { run: call, error } = useAsyncError();

  const step = run.steps.find((item) => item.position === position);
  const result = run.results.find((item) => item.position === position);
  const errorLines = (result?.log ?? []).slice(0, 20);

  async function submit() {
    if (!repositoryId) return;
    setBusy(true);
    const filed = await call(
      () => api.fileUatIssue(teamId, run.id, position, { repository_id: repositoryId, mode }),
      { fallback: "The GitHub issue could not be filed." }
    );
    setBusy(false);
    if (filed) onFiled();
  }

  return (
    <UatDialog
      drawer
      title={mode === "comment" ? "Add to GitHub issue" : "File GitHub issue"}
      description="Check what will be shared before it goes to GitHub."
      busy={busy}
      onClose={onClose}
      onSubmit={submit}
      footer={
        <>
          <button type="button" className="btn-base btn-ghost" disabled={busy} onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn-base btn-primary" disabled={busy || !repositoryId}>
            {busy ? "Sending…" : mode === "comment" ? "Add comment" : "File issue"}
          </button>
        </>
      }
    >
      {!github ? (
        <p className="uat-muted" role="status">
          Loading your repositories…
        </p>
      ) : repositories.length === 0 ? (
        <div className="uat-notice">
          {github.error
            ? github.error.message
            : "No GitHub repositories are available to you. Choose repositories in "}
          {!github.error && <Link href="/settings">Settings</Link>}
          {!github.error && "."}
        </div>
      ) : (
        <>
          <label className="uat-label">
            Repository
            <select
              className="field"
              value={repositoryId ?? ""}
              onChange={(event) => {
                setPicked(event.target.value);
                setModeChoice(null);
              }}
            >
              {repositories.map((repo) => (
                <option key={repo.id} value={repo.id}>
                  {repo.full_name}
                </option>
              ))}
            </select>
            {flow.github_repository_id &&
              !repositories.some((repo) => repo.id === flow.github_repository_id) && (
                <span className="uat-hint">
                  You no longer have access to this flow&apos;s repository. Pick a new destination.
                </span>
              )}
          </label>
          {canComment && flow.open_issue && (
            <fieldset className="uat-choice">
              <legend className="uat-label">Where</legend>
              <label className="uat-check">
                <input
                  type="radio"
                  name="uat-issue-mode"
                  checked={mode === "comment"}
                  onChange={() => setModeChoice("comment")}
                />
                <span>
                  Comment on #{flow.open_issue.number}
                  <small>This flow already has an open issue for earlier failures.</small>
                </span>
              </label>
              <label className="uat-check">
                <input
                  type="radio"
                  name="uat-issue-mode"
                  checked={mode === "new"}
                  onChange={() => setModeChoice("new")}
                />
                <span>
                  New issue
                  <small>Use this when it is a different problem.</small>
                </span>
              </label>
            </fieldset>
          )}
        </>
      )}

      <div>
        <p className="uat-eyebrow">Preview</p>
        <div className="uat-preview">
          <b>
            {flow.key} failed: {flow.name} (step {position})
          </b>
          {"\n\n"}
          Step {position}: {step?.action}
          {step?.expected ? `\nExpected: ${step.expected}` : ""}
          {result?.note ? `\nObserved: ${result.note}` : ""}
          {result?.observed_url ? `\nPage: ${result.observed_url}` : ""}
          {`\nReported by: ${run.agent}`}
          {errorLines.length ? `\n\nConsole and network log:\n${errorLines.join("\n")}` : ""}
        </div>
        <p className="uat-hint">
          The screenshot stays in Mokara. Check the text above for private information before you
          send it.
        </p>
      </div>
      <ErrorBanner message={error?.message} />
    </UatDialog>
  );
}
