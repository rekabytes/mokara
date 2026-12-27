"use client";
import { count } from "@mokara/shared/format";
import { useState } from "react";
import { AppDialog } from "@/components/AppDialog";
import { ErrorBanner } from "@/components/ErrorBanner";
import { useAsyncError } from "@/hooks/useAsyncError";
import { api } from "@/lib/api";
import type { UatWebsite, UatWebsiteDraft } from "@/lib/uat";
import { DeleteButton } from "./DeleteButton";
import { trimmed, UatWebsiteFields, websiteProblem } from "./UatWebsiteFields";

export function UatWebsiteDialog({
  teamId,
  website,
  tests,
  onClose,
  onSaved,
}: {
  teamId: string;
  website: UatWebsite;
  tests: number;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [draft, setDraft] = useState<UatWebsiteDraft>({
    name: website.name,
    base_url: website.base_url,
    environment: website.environment,
  });
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const { run, error, clearError } = useAsyncError();
  async function act(work: () => Promise<unknown>) {
    setBusy(true);
    clearError();
    const done = await run(work, { loginFrom: "/uat" });
    setBusy(false);
    if (done) onSaved();
  }
  function save() {
    const wrong = websiteProblem(draft);
    setProblem(wrong);
    if (!wrong) void act(() => api.updateUatWebsite(teamId, website.id, trimmed(draft)));
  }
  return (
    <AppDialog
      size="medium"
      title="Edit website"
      help="A new address applies to every test on this website."
      busy={busy}
      onSubmit={save}
      onClose={onClose}
      footer={
        <>
          <DeleteButton
            sure={tests ? `Delete website and ${count(tests, "test")}` : "Delete website"}
            busy={busy}
            onDelete={() => void act(() => api.deleteUatWebsite(teamId, website.id))}
          />
          <button type="button" className="app-button is-quiet" disabled={busy} onClick={onClose}>
            Cancel
          </button>
          <button className="app-button" disabled={busy}>
            {busy ? "Saving…" : "Save"}
          </button>
        </>
      }
    >
      <fieldset disabled={busy}>
        <UatWebsiteFields value={draft} onChange={setDraft} />
      </fieldset>
      <ErrorBanner className="mt-4" message={problem ?? error?.message} />
    </AppDialog>
  );
}
