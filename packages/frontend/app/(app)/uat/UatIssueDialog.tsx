"use client";
import { useCallback, useState } from "react";
import Link from "next/link";
import { AppDialog } from "@/components/AppDialog";
import { AppOption } from "@/components/AppOption";
import { AppSelect } from "@/components/AppSelect";
import { ErrorBanner } from "@/components/ErrorBanner";
import { useAsyncError } from "@/hooks/useAsyncError";
import { useLive } from "@/hooks/use-live";
import { api } from "@/lib/api";
import type { UatFlowDetail, UatRunDetail } from "@/lib/uat";
import type { StepView } from "./uat-model";

const LOG_LINES = 20;

/** Shows what goes to GitHub before it goes. */
export function UatIssueDialog({
  teamId,
  flow,
  run,
  view,
  onClose,
  onFiled,
}: {
  teamId: string;
  flow: UatFlowDetail;
  run: UatRunDetail;
  view: StepView;
  onClose: () => void;
  onFiled: () => void;
}) {
  const github = useLive(useCallback((signal) => api.getGitHubIntegration(signal), []));
  const repositories =
    github.data?.connection?.repositories.filter((repo) => repo.enabled && repo.available) ?? [];
  const usual = repositories.find((repo) => repo.id === flow.github_repository_id);
  const [picked, setPicked] = useState<string | null>(null);
  const repositoryId = picked ?? usual?.id ?? repositories[0]?.id ?? null;
  // The open issue lives in the test's own repository.
  const existing = repositoryId === flow.github_repository_id ? flow.open_issue : null;
  const [wantsNew, setWantsNew] = useState(false);
  const mode = existing && !wantsNew ? "comment" : "new";
  const [busy, setBusy] = useState(false);
  const { run: call, error, clearError } = useAsyncError();
  const { position, action, expected, result } = view;
  const log = result?.log.slice(0, LOG_LINES) ?? [];

  async function send() {
    if (!repositoryId) return;
    setBusy(true);
    clearError();
    const filed = await call(
      () => api.fileUatIssue(teamId, run.id, position, { repository_id: repositoryId, mode }),
      { fallback: "The GitHub issue wasn’t filed.", loginFrom: "/uat" }
    );
    setBusy(false);
    if (filed) onFiled();
  }

  return (
    <AppDialog
      size="medium"
      title="File GitHub issue"
      help="Check what will be shared before you send it."
      busy={busy}
      onSubmit={() => void send()}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="app-button is-quiet" disabled={busy} onClick={onClose}>
            Cancel
          </button>
          <button className="app-button" disabled={busy || !repositoryId}>
            {busy ? "Sending…" : mode === "comment" ? `Add to #${existing?.number}` : "File issue"}
          </button>
        </>
      }
    >
      {github.waiting ? (
        <p className="work-tip" role="status">
          Loading your repositories…
        </p>
      ) : github.error ? (
        <ErrorBanner className="mt-4" message={github.error.message} />
      ) : repositories.length === 0 ? (
        <p className="work-tip">
          You have no GitHub repositories here yet. Choose some in{" "}
          <Link href="/settings#github">Settings</Link>.
        </p>
      ) : (
        <fieldset disabled={busy}>
          <label className="app-dialog-field">
            Repository
            <AppSelect
              value={repositoryId ?? ""}
              onChange={(event) => {
                setPicked(event.target.value);
                setWantsNew(false);
              }}
            >
              {repositories.map((repo) => (
                <option key={repo.id} value={repo.id}>
                  {repo.full_name}
                </option>
              ))}
            </AppSelect>
            {flow.github_repository_id && !usual && (
              <small>You no longer have access to this test’s repository. Pick another one.</small>
            )}
          </label>
          {existing && (
            <div className="uat-where" role="radiogroup" aria-labelledby="uat-where">
              <p className="app-dialog-field" id="uat-where">
                Where
              </p>
              <AppOption
                name="uat-where"
                checked={mode === "comment"}
                title={`Add to issue #${existing.number}`}
                note="Already open for this test"
                onPick={() => setWantsNew(false)}
              />
              <AppOption
                name="uat-where"
                checked={mode === "new"}
                title="New issue"
                note="For a different problem"
                onPick={() => setWantsNew(true)}
              />
            </div>
          )}
        </fieldset>
      )}
      <p className="app-dialog-field">What gets sent</p>
      <div className="uat-sent">
        <b>
          {flow.key} failed: {flow.name} (step {position})
        </b>
        {`\nStep ${position}: ${action}`}
        {expected && `\nExpected: ${expected}`}
        {result?.note && `\nObserved: ${result.note}`}
        {result?.observed_url && `\nPage: ${result.observed_url}`}
        {`\nReported by: ${run.agent}`}
        {log.length > 0 && `\n\n${log.join("\n")}`}
      </div>
      <p className="uat-hint">
        The screenshot stays in Mokara. Look for private information in the text above.
      </p>
      <ErrorBanner className="mt-4" message={error?.message} />
    </AppDialog>
  );
}
