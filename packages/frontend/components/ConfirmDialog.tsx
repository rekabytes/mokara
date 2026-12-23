"use client";
import type { ReactNode } from "react";
import { AppDialog } from "@/components/AppDialog";
import { ErrorBanner } from "@/components/ErrorBanner";
import { useAction } from "@/hooks/use-action";

/** Asks before something that is hard to undo, and stays open when it fails. */
export function ConfirmDialog({
  title,
  help,
  action,
  danger = false,
  failed,
  onConfirm,
  onDone,
  onClose,
}: {
  title: string;
  help: ReactNode;
  action: string;
  danger?: boolean;
  /** Shown when the server gives no better reason. */
  failed: string;
  onConfirm: () => Promise<unknown>;
  onDone: () => void;
  onClose: () => void;
}) {
  const { act, busy, error } = useAction();
  async function confirm() {
    const done = await act(
      async () => {
        await onConfirm();
        return true;
      },
      { fallback: failed }
    );
    if (done) onDone();
  }
  return (
    <AppDialog
      title={title}
      help={help}
      busy={busy}
      onSubmit={() => void confirm()}
      onClose={onClose}
      footer={
        <>
          <button
            type="button"
            data-autofocus
            className="app-button is-quiet"
            disabled={busy}
            onClick={onClose}
          >
            Cancel
          </button>
          <button className={danger ? "app-button is-danger" : "app-button"} disabled={busy}>
            {busy ? "One moment…" : action}
          </button>
        </>
      }
    >
      <ErrorBanner className="mt-4" message={error?.message} />
    </AppDialog>
  );
}
