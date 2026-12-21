"use client";
import { useState } from "react";
import { api } from "@/lib/api";
import { ErrorBanner } from "@/components/ErrorBanner";
import { useAsyncError } from "@/hooks/useAsyncError";
import { UAT_ENVIRONMENTS, type UatEnvironment, type UatWebsite } from "@/lib/uat";
import { ENVIRONMENT_LABELS } from "./uat-model";
import { UatDialog } from "./UatDialog";

export function UatWebsiteDialog({
  teamId,
  website,
  flowCount,
  onClose,
  onSaved,
}: {
  teamId: string;
  website: UatWebsite;
  flowCount: number;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [name, setName] = useState(website.name),
    [url, setUrl] = useState(website.base_url),
    [environment, setEnvironment] = useState<UatEnvironment>(website.environment);
  const [busy, setBusy] = useState(false),
    [confirmDelete, setConfirmDelete] = useState(false);
  const { run, error } = useAsyncError();

  async function act(work: () => Promise<unknown>) {
    setBusy(true);
    const done = await run(work);
    setBusy(false);
    if (done) onSaved();
  }

  return (
    <UatDialog
      title={`Edit ${website.name}`}
      description="Changing the address points every flow on this website at the new one."
      busy={busy}
      onClose={onClose}
      onSubmit={() =>
        act(() =>
          api.updateUatWebsite(teamId, website.id, {
            name: name.trim(),
            base_url: url.trim(),
            environment,
          })
        )
      }
      footer={
        <>
          {confirmDelete ? (
            <button
              type="button"
              className="btn-base btn-ghost btn-danger"
              disabled={busy}
              onClick={() => act(() => api.deleteUatWebsite(teamId, website.id))}
            >
              {flowCount === 0
                ? "Delete website"
                : `Delete website and ${flowCount} ${flowCount === 1 ? "flow" : "flows"}`}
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
          )}
          <span className="uat-grow" />
          <button type="button" className="btn-base btn-ghost" disabled={busy} onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn-base btn-primary" disabled={busy || !name.trim()}>
            {busy ? "Saving…" : "Save"}
          </button>
        </>
      }
    >
      <div className="uat-grid-2">
        <label className="uat-label">
          Website name
          <input
            className="field"
            value={name}
            maxLength={80}
            onChange={(event) => setName(event.target.value)}
          />
        </label>
        <label className="uat-label">
          Environment
          <select
            className="field"
            value={environment}
            onChange={(event) => {
              const value = UAT_ENVIRONMENTS.find((item) => item === event.target.value);
              if (value) setEnvironment(value);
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
          value={url}
          onChange={(event) => setUrl(event.target.value)}
        />
      </label>
      <ErrorBanner message={error?.message} />
    </UatDialog>
  );
}
