"use client";
import { useRef, useState } from "react";
import { ErrorBanner } from "@/components/ErrorBanner";
import { useAsyncError } from "@/hooks/useAsyncError";
import { api } from "@/lib/api";
import { goalValue, type KpiGoalEntry } from "@/lib/kpi-goals";

const when = new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" });

function title(entry: KpiGoalEntry) {
  if (entry.kind === "created") return "Created";
  if (entry.kind === "check_in")
    return `Checked in ${goalValue(entry.snapshot, entry.value ?? "0")}`;
  return entry.snapshot.archived ? "Details changed, archived" : "Details changed";
}

/** Everything ever saved on this KPI, corrections included. Read when asked. */
export function KpiChanges({ teamId, goalId }: { teamId: string; goalId: string }) {
  const [list, setList] = useState<{ rows: KpiGoalEntry[]; next: string | null } | null>(null);
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  const { run, error } = useAsyncError();
  const read = async () => {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    const page = await run(() => api.kpiGoalHistory(teamId, goalId, list?.next ?? undefined), {
      fallback: "Couldn’t load the changes.",
    });
    if (page)
      setList((old) => ({
        rows: [...(old?.rows ?? []), ...page.entries],
        next: page.next_cursor,
      }));
    pending.current = false;
    setBusy(false);
  };
  return (
    <section>
      <h3>Every change</h3>
      {list && (
        <ol className="kpi-changes">
          {list.rows.map((entry) => (
            <li key={entry.id}>
              <b>{title(entry)}</b>
              <small>
                {entry.author_name}, {when.format(new Date(entry.created_at))}
              </small>
            </li>
          ))}
        </ol>
      )}
      <ErrorBanner className="mt-3" message={error?.message} />
      {(!list || list.next) && (
        <button
          type="button"
          className="analytics-link"
          disabled={busy}
          onClick={() => void read()}
        >
          {busy ? "Loading…" : list ? "Show older changes" : "Show who changed what"}
        </button>
      )}
    </section>
  );
}
