"use client";
import { useCallback } from "react";
import { useLive } from "@/hooks/use-live";
import { api } from "@/lib/api";
import { goalValue, type KpiGoal } from "@/lib/kpi-goals";
import { periodName } from "./kpi-model";

/** This period next to the one before it. Each keeps its own target. */
export function KpiCompare({
  teamId,
  goal,
  today,
  onOpen,
}: {
  teamId: string;
  goal: KpiGoal;
  today: string;
  onOpen: (id: string) => void;
}) {
  const { id, revision } = goal;
  const { data } = useLive(
    useCallback(() => api.kpiGoalPeriods(teamId, id), [teamId, id]),
    { version: revision }
  );
  if (!data) return null;
  const { previous, next } = data;
  const running = goal.start_date <= today && goal.end_date >= today;
  const row = (label: string, value: (item: KpiGoal) => string) =>
    previous && (
      <tr>
        <th scope="row">{label}</th>
        <td>{value(previous)}</td>
        <td>{value(goal)}</td>
      </tr>
    );
  return (
    <section>
      <h3>{previous ? "Compared with the period before" : "Other periods"}</h3>
      {previous && (
        <table className="kpi-compare">
          <thead>
            <tr>
              <td />
              <th scope="col">{periodName(previous, today)}</th>
              <th scope="col">
                {periodName(goal, today)}
                {running && " so far"}
              </th>
            </tr>
          </thead>
          <tbody>
            {row("Result", (item) =>
              item.current_value === null ? "None" : goalValue(item, item.current_value)
            )}
            {row("Target", (item) => goalValue(item, item.target))}
            {row("Reached", (item) =>
              item.progress === null ? "No result" : `${Math.floor(item.progress)}%`
            )}
          </tbody>
        </table>
      )}
      <div className="kpi-periods">
        {previous && (
          <button type="button" className="analytics-link" onClick={() => onOpen(previous.id)}>
            Open {periodName(previous, today)}
          </button>
        )}
        {next && (
          <button type="button" className="analytics-link" onClick={() => onOpen(next.id)}>
            Open {periodName(next, today)}
          </button>
        )}
      </div>
    </section>
  );
}
