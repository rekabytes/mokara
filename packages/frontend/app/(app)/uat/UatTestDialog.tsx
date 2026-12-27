"use client";
import { COUNTS, TEXT } from "@mokara/shared/limits";
import { useCallback, useState } from "react";
import Link from "next/link";
import { AppDialog } from "@/components/AppDialog";
import { AppSelect } from "@/components/AppSelect";
import { ErrorBanner } from "@/components/ErrorBanner";
import { LineIcon } from "@/components/LineIcon";
import { useAsyncError } from "@/hooks/useAsyncError";
import { useLive } from "@/hooks/use-live";
import { api } from "@/lib/api";
import type { UatFlowDetail, UatWebsite, UatWebsiteDraft } from "@/lib/uat";
import { DeleteButton } from "./DeleteButton";
import { trimmed, UatWebsiteFields, websiteProblem } from "./UatWebsiteFields";
import { host } from "./uat-model";

const NEW_WEBSITE = "new";

type StepDraft = { key: number; action: string; expected: string };

export function UatTestDialog({
  teamId,
  websites,
  flow,
  websiteId,
  onClose,
  onWebsiteAdded,
  onSaved,
  onDeleted,
}: {
  teamId: string;
  websites: UatWebsite[];
  flow: UatFlowDetail | null;
  websiteId: string | null;
  onClose: () => void;
  onWebsiteAdded: () => void;
  onSaved: (flow: UatFlowDetail) => void;
  onDeleted: () => void;
}) {
  const github = useLive(useCallback((signal) => api.getGitHubIntegration(signal), []));
  const repositories =
    github.data?.connection?.repositories.filter((repo) => repo.enabled && repo.available) ?? [];

  // A website saved during a failed test save stays selected for the retry.
  const [added, setAdded] = useState<UatWebsite | null>(null);
  const sites =
    added && !websites.some((item) => item.id === added.id) ? [...websites, added] : websites;
  const [siteId, setSiteId] = useState(websiteId ?? websites[0]?.id ?? NEW_WEBSITE);
  const [draft, setDraft] = useState<UatWebsiteDraft>({
    name: "",
    base_url: "",
    environment: "staging",
  });
  const [name, setName] = useState(flow?.name ?? "");
  const [path, setPath] = useState(flow?.start_path ?? "/");
  const [steps, setSteps] = useState<StepDraft[]>(() =>
    (flow?.steps ?? Array.from({ length: 3 }, () => ({ action: "", expected: "" }))).map(
      ({ action, expected }, key) => ({ key, action, expected })
    )
  );
  const [nextKey, setNextKey] = useState(steps.length);
  const [repositoryId, setRepositoryId] = useState(flow?.github_repository_id ?? "");
  const [autoFile, setAutoFile] = useState(flow?.auto_file_issues ?? false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const { run, error, clearError } = useAsyncError();

  const site = sites.find((item) => item.id === siteId) ?? null;
  const address = site?.base_url ?? draft.base_url.trim();
  const lostRepository =
    repositoryId !== "" && !repositories.some((repo) => repo.id === repositoryId);
  const write = (key: number, change: Partial<StepDraft>) =>
    setSteps((old) => old.map((step) => (step.key === key ? { ...step, ...change } : step)));

  function wrong() {
    const website = site ? null : websiteProblem(draft);
    if (website) return website;
    if (!name.trim()) return "Name the test.";
    if (!path.trim().startsWith("/")) return "The start page begins with a slash, such as /signup.";
    if (!steps.some((step) => step.action.trim())) return "Add at least one step.";
    if (steps.some((step) => !step.action.trim() && step.expected.trim()))
      return "One step says what to expect but not what to do.";
    return null;
  }

  async function save() {
    const found = wrong();
    setProblem(found);
    if (found) return;
    setBusy(true);
    clearError();
    const saved = await run(
      async () => {
        let website = site;
        if (!website) {
          website = (await api.createUatWebsite(teamId, trimmed(draft))).website;
          setAdded(website);
          setSiteId(website.id);
          onWebsiteAdded();
        }
        const input = {
          website_id: website.id,
          name: name.trim(),
          start_path: path.trim(),
          steps: steps
            .filter((step) => step.action.trim())
            .map((step) => ({ action: step.action.trim(), expected: step.expected.trim() })),
          github_repository_id: repositoryId || null,
          auto_file_issues: Boolean(repositoryId) && autoFile,
        };
        return flow ? api.updateUatFlow(teamId, flow.id, input) : api.createUatFlow(teamId, input);
      },
      { loginFrom: "/uat" }
    );
    setBusy(false);
    if (saved) onSaved(saved.flow);
  }

  async function remove() {
    if (!flow) return;
    setBusy(true);
    clearError();
    const done = await run(() => api.deleteUatFlow(teamId, flow.id), { loginFrom: "/uat" });
    setBusy(false);
    if (done) onDeleted();
  }

  return (
    <AppDialog
      size="wide"
      title={flow ? "Edit test" : "New test"}
      help="Write each step the way you would tell a teammate."
      busy={busy}
      onSubmit={() => void save()}
      onClose={onClose}
      footer={
        <>
          {flow && (
            <DeleteButton
              sure={flow.runs.length ? "Delete test and its runs" : "Delete test"}
              busy={busy}
              onDelete={() => void remove()}
            />
          )}
          <button type="button" className="app-button is-quiet" disabled={busy} onClick={onClose}>
            Cancel
          </button>
          <button className="app-button" disabled={busy}>
            {busy ? "Saving…" : flow ? "Save" : "Save test"}
          </button>
        </>
      }
    >
      <fieldset disabled={busy}>
        <label className="app-dialog-field">
          Website
          <AppSelect value={siteId} onChange={(event) => setSiteId(event.target.value)}>
            {sites.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}, {host(item.base_url)}
              </option>
            ))}
            <option value={NEW_WEBSITE}>Add a website…</option>
          </AppSelect>
        </label>
        {!site && (
          <>
            <UatWebsiteFields value={draft} onChange={setDraft} />
            <p className="uat-hint">
              Only test websites your team owns or is allowed to test. Agents don’t make real
              payments or change live records.
            </p>
          </>
        )}
        <div className="app-dialog-pair uat-stack">
          <label className="app-dialog-field">
            Test name
            <input
              data-autofocus
              maxLength={TEXT.testName}
              autoComplete="off"
              placeholder="Book a demo"
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
          </label>
          <label className="app-dialog-field">
            Start page
            <span className="uat-path">
              <span>{address ? host(address) : "your-site.com"}</span>
              <input
                maxLength={TEXT.testPath}
                autoComplete="off"
                value={path}
                onChange={(event) => setPath(event.target.value)}
              />
            </span>
          </label>
        </div>
        <div className="uat-edit-head" aria-hidden="true">
          <span />
          <span>Do this</span>
          <span>Expect this</span>
        </div>
        {steps.map((step, index) => (
          <div key={step.key} className="uat-edit-step app-dialog-field">
            <span>{index + 1}</span>
            <input
              aria-label={`Step ${index + 1}, do this`}
              // The step someone just added.
              autoFocus={step.key >= (flow?.steps.length ?? 3)}
              maxLength={TEXT.testStep}
              autoComplete="off"
              placeholder={index ? "Do this" : "Click Book a demo"}
              value={step.action}
              onChange={(event) => write(step.key, { action: event.target.value })}
            />
            <input
              aria-label={`Step ${index + 1}, expect this`}
              maxLength={TEXT.testStep}
              autoComplete="off"
              placeholder={index ? "Expect this" : "The booking form opens"}
              value={step.expected}
              onChange={(event) => write(step.key, { expected: event.target.value })}
            />
            <button
              type="button"
              aria-label={`Remove step ${index + 1}`}
              hidden={steps.length === 1}
              onClick={() => setSteps((old) => old.filter((item) => item.key !== step.key))}
            >
              <LineIcon name="close" size={15} weight={2} />
            </button>
          </div>
        ))}
        {steps.length < COUNTS.testSteps && (
          <button
            type="button"
            className="uat-link uat-add"
            onClick={() => {
              setSteps((old) => [...old, { key: nextKey, action: "", expected: "" }]);
              setNextKey(nextKey + 1);
            }}
          >
            <LineIcon name="plus" weight={2.4} />
            Add step
          </button>
        )}
        <label className="app-dialog-field">
          GitHub repository
          <AppSelect
            value={repositoryId}
            onChange={(event) => {
              setRepositoryId(event.target.value);
              if (!event.target.value) setAutoFile(false);
            }}
          >
            <option value="">No repository</option>
            {lostRepository && (
              <option value={repositoryId}>
                {github.waiting ? "Loading…" : "Current repository"}
              </option>
            )}
            {repositories.map((repo) => (
              <option key={repo.id} value={repo.id}>
                {repo.full_name}
              </option>
            ))}
          </AppSelect>
          {github.error ? (
            <small>Couldn’t load your repositories. {github.error.message}</small>
          ) : !github.waiting && lostRepository ? (
            <small>
              You no longer have access to this repository, so issues can’t be filed there.
            </small>
          ) : (
            !github.waiting &&
            repositories.length === 0 && (
              <small>
                To file issues, choose repositories in <Link href="/settings#github">Settings</Link>
                .
              </small>
            )
          )}
        </label>
        <button
          type="button"
          role="switch"
          className="app-switch uat-switch"
          aria-checked={autoFile}
          disabled={!repositoryId}
          onClick={() => setAutoFile(!autoFile)}
        >
          <span>
            <strong>File an issue when a step fails</strong>
            <small>
              Sends the step, the agent’s note and the browser errors without asking you first
            </small>
          </span>
          <i />
        </button>
      </fieldset>
      <ErrorBanner className="mt-4" message={problem ?? error?.message} />
    </AppDialog>
  );
}
