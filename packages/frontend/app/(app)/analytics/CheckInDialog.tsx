"use client";
import { TEXT } from "@mokara/shared/limits";
import { useState } from "react";
import { AppDialog } from "@/components/AppDialog";
import { ErrorBanner } from "@/components/ErrorBanner";
import { api } from "@/lib/api";
import type { KpiGoal } from "@/lib/kpi-goals";
import { amount } from "./kpi-model";
import { useSaveOnce } from "./use-save-once";

export function CheckInDialog({
  teamId,
  goal,
  today,
  onSaved,
  onClose,
}: {
  teamId: string;
  goal: KpiGoal;
  today: string;
  onSaved: (id: string) => void;
  onClose: () => void;
}) {
  const latest = goal.end_date < today ? goal.end_date : today;
  const [value, setValue] = useState(goal.current_value ?? "");
  const [date, setDate] = useState(latest);
  const [note, setNote] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const { save, busy, error } = useSaveOnce();
  async function submit() {
    const number = amount(value);
    const wrong =
      number === null
        ? "Enter the result as a number, such as 1250 or 12.5."
        : goal.measurement === "percentage" && (Number(number) < 0 || Number(number) > 100)
          ? "A percentage is between 0 and 100."
          : !date || date < goal.start_date || date > latest
            ? "Pick a date inside this period that isn’t in the future."
            : null;
    setProblem(wrong);
    if (wrong || number === null) return;
    const saved = await save(
      { expected_revision: goal.revision, value: number, observed_on: date, note: note.trim() },
      (input) => api.checkInKpiGoal(teamId, goal.id, input)
    );
    if (saved) onSaved(goal.id);
  }
  return (
    <AppDialog
      title="Check in"
      help={`${goal.name}. Enter the total so far, not what was added.`}
      busy={busy}
      onSubmit={() => void submit()}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="app-button is-quiet" disabled={busy} onClick={onClose}>
            Cancel
          </button>
          <button className="app-button" disabled={busy}>
            {busy ? "Saving…" : "Save check-in"}
          </button>
        </>
      }
    >
      <div className="app-dialog-pair">
        <label className="app-dialog-field">
          Result
          <input
            data-autofocus
            inputMode="decimal"
            autoComplete="off"
            value={value}
            disabled={busy}
            onFocus={(event) => event.target.select()}
            onChange={(event) => setValue(event.target.value)}
          />
        </label>
        <label className="app-dialog-field">
          Date
          <input
            type="date"
            min={goal.start_date}
            max={latest}
            value={date}
            disabled={busy}
            onChange={(event) => setDate(event.target.value)}
          />
        </label>
      </div>
      <label className="app-dialog-field">
        Note, optional
        <textarea
          rows={2}
          maxLength={TEXT.kpiNote}
          placeholder="What changed?"
          value={note}
          disabled={busy}
          onChange={(event) => setNote(event.target.value)}
        />
      </label>
      <ErrorBanner className="mt-4" message={problem ?? error?.message} />
    </AppDialog>
  );
}
