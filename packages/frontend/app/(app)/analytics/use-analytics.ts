"use client";
import { useCallback } from "react";
import { useLive } from "@/hooks/use-live";
import { api } from "@/lib/api";
import type { KpiGoal, KpiGoalList } from "@/lib/kpi-goals";
import { DAYS_READ } from "./overview-model";

async function allGoals(teamId: string, signal: AbortSignal): Promise<KpiGoalList> {
  const first = await api.listKpiGoals(teamId, undefined, signal);
  const goals: KpiGoal[] = [...first.goals];
  let cursor = first.next_cursor;
  while (cursor) {
    const page = await api.listKpiGoals(teamId, cursor, signal);
    goals.push(...page.goals);
    cursor = page.next_cursor;
  }
  return { ...first, goals, next_cursor: null };
}

/** Four separate reads, so one that fails doesn't take the others with it. */
export function useAnalytics(teamId: string) {
  return {
    activity: useLive(
      useCallback((signal) => api.getAnalytics(teamId, DAYS_READ, signal), [teamId])
    ),
    progress: useLive(useCallback((signal) => api.getProgress(teamId, signal), [teamId])),
    taskKpis: useLive(useCallback((signal) => api.getKpiProgress(teamId, signal), [teamId])),
    goals: useLive(useCallback((signal) => allGoals(teamId, signal), [teamId])),
  };
}

export type Read<T> = Pick<ReturnType<typeof useLive<T>>, "data" | "error" | "refresh">;
