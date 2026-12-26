"use client";
import { useState } from "react";
import { AppDialog } from "@/components/AppDialog";
import { ErrorBanner } from "@/components/ErrorBanner";
import { useAction } from "@/hooks/use-action";
import { api } from "@/lib/api";
import { newPasswordError, PASSWORD_GUIDANCE } from "@mokara/shared/passwords";

export function PasswordDialog({ onSaved, onClose }: { onSaved: () => void; onClose: () => void }) {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [again, setAgain] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const { act, busy, error } = useAction();

  async function submit() {
    const wrong = !current
      ? "Enter your current password."
      : (newPasswordError(next) ?? (next === again ? null : "The new passwords don’t match."));
    setProblem(wrong);
    if (wrong) return;
    const done = await act(
      async () => {
        await api.changePassword({ current_password: current, new_password: next });
        return true;
      },
      { fallback: "Couldn’t change the password. Try again." }
    );
    if (done) onSaved();
  }

  return (
    <AppDialog
      title="Change password"
      help="Every other device gets logged out."
      busy={busy}
      onSubmit={() => void submit()}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="app-button is-quiet" disabled={busy} onClick={onClose}>
            Cancel
          </button>
          <button className="app-button" disabled={busy}>
            {busy ? "Changing…" : "Change password"}
          </button>
        </>
      }
    >
      <fieldset disabled={busy}>
        <label className="app-dialog-field">
          Current password
          <input
            data-autofocus
            type="password"
            autoComplete="current-password"
            value={current}
            onChange={(event) => setCurrent(event.target.value)}
          />
        </label>
        <label className="app-dialog-field">
          New password
          <input
            type="password"
            autoComplete="new-password"
            value={next}
            onChange={(event) => setNext(event.target.value)}
          />
          <small>{PASSWORD_GUIDANCE}</small>
        </label>
        <label className="app-dialog-field">
          New password again
          <input
            type="password"
            autoComplete="new-password"
            value={again}
            onChange={(event) => setAgain(event.target.value)}
          />
        </label>
      </fieldset>
      <ErrorBanner className="mt-4" message={problem ?? error?.message} />
    </AppDialog>
  );
}
