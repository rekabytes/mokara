"use client";
import { useMemo, useState } from "react";
import { useAtomValue } from "jotai";
import { api } from "@/lib/api";
import { ErrorBanner } from "@/components/ErrorBanner";
import { useAsyncError } from "@/hooks/useAsyncError";
import {
  UAT_ENVIRONMENTS,
  type UatEnvironment,
  type UatFlowDetail,
  type UatWebsite,
} from "@/lib/uat";
import { ENVIRONMENT_LABELS, host, liveResource } from "./uat-model";
import { UatDialog } from "./UatDialog";

const NEW_SITE = "new";
const MAX_STEPS = 50;

type StepDraft = { key: number; action: string; expected: string };

export function UatFlowEditor({
  teamId,
  websites,
  flow,
  websiteId,
  onClose,
  onSaved,
  onDeleted,
}: {
  teamId: string;
  websites: UatWebsite[];
  flow: UatFlowDetail | null;
  websiteId: string | null;
  onClose: () => void;
  onSaved: (flow: UatFlowDetail, created: boolean) => void;
  onDeleted: () => void;
}) {
  const github = useAtomValue(
    useMemo(() => liveResource((signal) => api.getGitHubIntegration(signal)), []).view
  );
  const repositories =
    github?.data?.connection?.repositories.filter((repo) => repo.enabled && repo.available) ?? [];

  // A website saved during a failed flow save stays selected for the retry.
  const [added, setAdded] = useState<UatWebsite | null>(null);
  const sites = added ? [...websites, added] : websites;
  const [siteId, setSiteId] = useState(
    websiteId ?? flow?.website_id ?? websites[0]?.id ?? NEW_SITE
  );
  const [siteName, setSiteName] = useState(""),
    [siteUrl, setSiteUrl] = useState(""),
    [siteEnv, setSiteEnv] = useState<UatEnvironment>("staging");
  const [name, setName] = useState(flow?.name ?? ""),
    [path, setPath] = useState(flow?.start_path ?? "/");
  const [steps, setSteps] = useState<StepDraft[]>(() =>
    (flow?.steps.length ? flow.steps : [{ action: "", expected: "" }]).map((step, key) => ({
      key,
      action: step.action,
      expected: step.expected,
    }))
  );
  const [nextKey, setNextKey] = useState(steps.length);
  const [repositoryId, setRepositoryId] = useState(flow?.github_repository_id ?? "");
  const [autoFile, setAutoFile] = useState(flow?.auto_file_issues ?? false);
  const [busy, setBusy] = useState(false),
    [confirmDelete, setConfirmDelete] = useState(false),
    [problem, setProblem] = useState<string | null>(null);
  const { run, error } = useAsyncError();

  const site = sites.find((item) => item.id === siteId) ?? null;
  const prefix = site ? host(site.base_url) : siteUrl ? host(siteUrl) : "your-site.com";
  const keepsLostRepository =
    repositoryId !== "" && !repositories.some((repo) => repo.id === repositoryId);

  function check() {
    if (!site) {
      if (!siteName.trim()) return "Name the website.";
      try {
        const url = new URL(siteUrl.trim());
        if (url.protocol !== "https:" && url.protocol !== "http:") throw new Error("protocol");
      } catch {
        return "Enter the website's address, such as https://staging.example.com.";
      }
    }
    if (!name.trim()) return "Name the flow.";
    if (!path.trim().startsWith("/")) return "The start page must begin with /.";
    if (!steps.some((step) => step.action.trim())) return "Add at least one step.";
    if (autoFile && !repositoryId) return "Choose a repository before filing issues automatically.";
    return null;
  }

  async function save() {
    const invalid = check();
    setProblem(invalid);
    if (invalid) return;
    setBusy(true);
    try {
      let website = site;
      if (!website) {
        const created = await run(() =>
          api.createUatWebsite(teamId, {
            name: siteName.trim(),
            base_url: siteUrl.trim(),
            environment: siteEnv,
          })
        );
        if (!created) return;
        website = created.website;
        setAdded(website);
        setSiteId(website.id);
      }
      const draft = {
        website_id: website.id,
        name: name.trim(),
        start_path: path.trim(),
        steps: steps
          .filter((step) => step.action.trim())
          .map((step) => ({ action: step.action.trim(), expected: step.expected.trim() })),
        github_repository_id: repositoryId || null,
        auto_file_issues: Boolean(repositoryId) && autoFile,
      };
      const saved = await run(() =>
        flow ? api.updateUatFlow(teamId, flow.id, draft) : api.createUatFlow(teamId, draft)
      );
      if (saved) onSaved(saved.flow, !flow);
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!flow) return;
    setBusy(true);
    const done = await run(() => api.deleteUatFlow(teamId, flow.id));
    setBusy(false);
    if (done) onDeleted();
  }

  return (
    <UatDialog
      wide
      title={flow ? `Edit ${flow.key}` : "New test flow"}
      description="Pick a website, then write the steps the way you would explain them to a teammate. Your agent runs it later."
      busy={busy}
      onClose={onClose}
      onSubmit={save}
      footer={
        <>
          {flow &&
            (confirmDelete ? (
              <button
                type="button"
                className="btn-base btn-ghost btn-danger"
                disabled={busy}
                onClick={remove}
              >
                Delete flow and its runs
              </button>
            ) : (
              <button
                type="button"
                className="btn-base btn-ghost"
                disabled={busy}
                onClick={() => setConfirmDelete(true)}
              >
                Delete
              </button>
            ))}
          <span className="uat-grow" />
          <button type="button" className="btn-base btn-ghost" disabled={busy} onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn-base btn-primary" disabled={busy}>
            {busy ? "Saving…" : "Save flow"}
          </button>
        </>
      }
    >
      <label className="uat-label">
        Website
        <select
          className="field"
          value={siteId}
          onChange={(event) => setSiteId(event.target.value)}
        >
          {sites.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name} · {host(item.base_url)}
            </option>
          ))}
          <option value={NEW_SITE}>Add a website…</option>
        </select>
      </label>
      {!site && (
        <div className="uat-new-site">
          <div className="uat-grid-2">
            <label className="uat-label">
              Website name
              <input
                className="field"
                value={siteName}
                maxLength={80}
                onChange={(event) => setSiteName(event.target.value)}
                placeholder="Customer portal"
              />
            </label>
            <label className="uat-label">
              Environment
              <select
                className="field"
                value={siteEnv}
                onChange={(event) => {
                  const value = UAT_ENVIRONMENTS.find((item) => item === event.target.value);
                  if (value) setSiteEnv(value);
                }}
              >
                {UAT_ENVIRONMENTS.map((item) => (
                  <option key={item} value={item}>
                    {ENVIRONMENT_LABELS[item]}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <label className="uat-label">
            Base URL
            <input
              className="field uat-mono"
              type="url"
              value={siteUrl}
              onChange={(event) => setSiteUrl(event.target.value)}
              placeholder="https://staging.example.com"
            />
            <span className="uat-hint">
              Only test sites your team owns or may test. Agents do not submit real payments or
              change live records.
            </span>
          </label>
        </div>
      )}
      <div className="uat-grid-2">
        <label className="uat-label">
          Flow name
          <input
            className="field"
            value={name}
            maxLength={120}
            onChange={(event) => setName(event.target.value)}
            placeholder="Book a demo"
          />
        </label>
        <label className="uat-label">
          Start page
          <span className="uat-url-field">
            <span>{prefix}</span>
            <input
              className="field"
              value={path}
              maxLength={500}
              onChange={(event) => setPath(event.target.value)}
            />
          </span>
        </label>
      </div>

      <div className="uat-steps-edit">
        <p className="uat-label">Steps</p>
        <div className="uat-step-row uat-step-row-head" aria-hidden="true">
          <span />
          <span>Do this</span>
          <span>Expect this</span>
          <span />
        </div>
        {steps.map((step, index) => (
          <div className="uat-step-row" key={step.key}>
            <span className="uat-step-number">{index + 1}</span>
            <input
              className="field"
              aria-label={`Step ${index + 1}: do this`}
              value={step.action}
              maxLength={500}
              placeholder="Click Book a demo"
              onChange={(event) =>
                setSteps((old) =>
                  old.map((item) =>
                    item.key === step.key ? { ...item, action: event.target.value } : item
                  )
                )
              }
            />
            <input
              className="field"
              aria-label={`Step ${index + 1}: expect this`}
              value={step.expected}
              maxLength={500}
              placeholder="The booking form opens"
              onChange={(event) =>
                setSteps((old) =>
                  old.map((item) =>
                    item.key === step.key ? { ...item, expected: event.target.value } : item
                  )
                )
              }
            />
            <button
              type="button"
              className="uat-icon-button uat-icon-button-sm"
              aria-label={`Remove step ${index + 1}`}
              disabled={steps.length === 1}
              onClick={() => setSteps((old) => old.filter((item) => item.key !== step.key))}
            >
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path
                  d="m6 6 12 12M18 6 6 18"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
              </svg>
            </button>
          </div>
        ))}
        {steps.length < MAX_STEPS && (
          <button
            type="button"
            className="uat-add-step"
            onClick={() => {
              setSteps((old) => [...old, { key: nextKey, action: "", expected: "" }]);
              setNextKey((key) => key + 1);
            }}
          >
            + Add step
          </button>
        )}
      </div>

      <div className="uat-grid-2">
        <label className="uat-label">
          GitHub repository
          <select
            className="field"
            value={repositoryId}
            onChange={(event) => {
              setRepositoryId(event.target.value);
              if (!event.target.value) setAutoFile(false);
            }}
          >
            <option value="">No repository</option>
            {keepsLostRepository && (
              <option value={repositoryId}>{github ? "Current repository" : "Loading…"}</option>
            )}
            {repositories.map((repo) => (
              <option key={repo.id} value={repo.id}>
                {repo.full_name}
              </option>
            ))}
          </select>
          {github && keepsLostRepository && (
            <span className="uat-hint">
              You no longer have access to this repository, so issues cannot be filed there.
            </span>
          )}
          {github && repositories.length === 0 && !keepsLostRepository && (
            <span className="uat-hint">Connect GitHub and choose repositories in Settings.</span>
          )}
        </label>
        <label className="uat-label">
          When a step fails
          <select
            className="field"
            value={autoFile ? "auto" : "review"}
            disabled={!repositoryId}
            onChange={(event) => setAutoFile(event.target.value === "auto")}
          >
            <option value="review">Let me review before filing</option>
            <option value="auto">File or update an issue automatically</option>
          </select>
          {autoFile && (
            <span className="uat-hint">
              Issues include the step, the agent&apos;s note and log lines. Make sure your test data
              has no private information.
            </span>
          )}
        </label>
      </div>
      <ErrorBanner message={problem ?? error?.message} />
    </UatDialog>
  );
}
