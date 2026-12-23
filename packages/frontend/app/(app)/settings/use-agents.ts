"use client";
import { useLive } from "@/hooks/use-live";
import { api } from "@/lib/api";

const readAgents = (signal: AbortSignal) => api.listMcpConnections(signal);
const readActivity = (signal: AbortSignal) => api.listMcpActivity(signal);

/** Two reads, so the agents still show when their history doesn't load. */
export function useAgents() {
  const connections = useLive(readAgents);
  const history = useLive(readActivity);
  return {
    list: connections.data?.connections ?? null,
    failed: connections.data ? null : connections.error,
    activity: history.data?.activity ?? null,
    activityFailed: history.data ? null : history.error,
    refresh: () => {
      connections.refresh();
      history.refresh();
    },
  };
}
