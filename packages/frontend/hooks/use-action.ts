"use client";
import { useCallback, useRef, useState } from "react";
import { useAsyncError, type RunOptions } from "@/hooks/useAsyncError";

/** One request at a time, with its busy state and error. A second click while
 * one is running does nothing. Answers null when it failed. */
export function useAction() {
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  const { run, error, setError, clearError } = useAsyncError();
  const act = useCallback(
    async <T>(send: () => Promise<T>, options?: RunOptions): Promise<T | null> => {
      if (pending.current) return null;
      pending.current = true;
      setBusy(true);
      clearError();
      try {
        return await run(send, options);
      } finally {
        pending.current = false;
        setBusy(false);
      }
    },
    [run, clearError]
  );
  return { act, busy, error, setError, clearError };
}
