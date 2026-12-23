"use client";
import { useState } from "react";
import { useAction } from "@/hooks/use-action";
import { useLive } from "@/hooks/use-live";
import { api, type GitHubIntegration } from "@/lib/api";
import { isActive, switchedIds } from "./repositories";

const read = (signal: AbortSignal) => api.getGitHubIntegration(signal);
const activeIds = (integration: GitHubIntegration | null) =>
  new Set(integration?.connection?.repositories.filter(isActive).map((row) => row.id));

export function useGitHub() {
  const live = useLive(read);
  const { act, busy, error } = useAction();
  // Every change answers with the whole connection, so there's no need to read it again.
  const [answer, setAnswer] = useState<GitHubIntegration | null>(null);
  const [checked, setChecked] = useState<GitHubIntegration | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const data = answer ?? live.data;

  async function open(kind: "connect" | "install") {
    setMessage(null);
    const result = await act(kind === "connect" ? api.connectGitHub : api.installGitHub, {
      fallback: "Couldn’t open GitHub. Try again.",
    });
    if (result) window.location.assign(result.url);
  }
  async function check() {
    setMessage(null);
    const result = await act(() => api.refreshGitHub(), {
      fallback: "Couldn’t check GitHub. Try again.",
    });
    if (!result) return;
    setAnswer(result);
    setChecked(result);
    setMessage("Your repositories are up to date.");
  }
  async function toggle(id: string) {
    const repositories = data?.connection?.repositories;
    if (!repositories) return;
    setMessage(null);
    const result = await act(() => api.setGitHubRepositories(switchedIds(repositories, id)), {
      fallback: "Couldn’t save that. Try again.",
    });
    if (result) setAnswer(result);
  }

  return {
    data,
    /** On when the list was last read from GitHub or the server. */
    first: activeIds(checked ?? live.data),
    failed: data ? null : live.error,
    retry: live.refresh,
    busy,
    error,
    message,
    open,
    check,
    toggle,
    disconnected: () => {
      setMessage(null);
      if (data) setAnswer({ ...data, connection: null });
    },
  };
}
