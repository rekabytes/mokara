"use client";
import { TEXT } from "@mokara/shared/limits";
import { useState } from "react";
import { AppDialog } from "@/components/AppDialog";
import { ErrorBanner } from "@/components/ErrorBanner";
import { useAction } from "@/hooks/use-action";
import { api, type KpiProgress } from "@/lib/api";

/** A KPI that moves with its tasks has only a name. */
export function TaskKpiDialog({
  teamId,
  kpi,
  onSaved,
  onClose,
}: {
  teamId: string;
  kpi: KpiProgress | null;
  onSaved: (id: string) => void;
  onClose: () => void;
}) {
  const [name, setName] = useState(kpi?.name ?? "");
  const [problem, setProblem] = useState<string | null>(null);
  const { act, busy, error } = useAction();
  async function submit() {
    const trimmed = name.trim();
    setProblem(trimmed ? null : "Give the KPI a name.");
    if (!trimmed) return;
    const saved = await act(
      () =>
        kpi ? api.updateKpi(kpi.id, { name: trimmed }) : api.createKpi(teamId, { name: trimmed }),
      { fallback: "Couldn’t save the KPI. Try again.", loginFrom: "/analytics" }
    );
    if (saved) onSaved(saved.kpi.id);
  }
  return (
    <AppDialog
      title={kpi ? "Rename KPI" : "New KPI from tasks"}
      help={
        kpi
          ? undefined
          : "Create it, then choose it on the tasks that count toward it. It moves as they get done."
      }
      busy={busy}
      onSubmit={() => void submit()}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="app-button is-quiet" disabled={busy} onClick={onClose}>
            Cancel
          </button>
          <button className="app-button" disabled={busy}>
            {busy ? "Saving…" : kpi ? "Save" : "Create KPI"}
          </button>
        </>
      }
    >
      <label className="app-dialog-field">
        Name
        <input
          data-autofocus
          maxLength={TEXT.taskKpiName}
          autoComplete="off"
          placeholder="Release quality"
          disabled={busy}
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
      </label>
      <ErrorBanner className="mt-4" message={problem ?? error?.message} />
    </AppDialog>
  );
}
