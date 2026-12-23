"use client";
import { useRef, useState } from "react";
import { useAsyncError } from "@/hooks/useAsyncError";

/** One save at a time. The same input keeps its request id, so sending it again
 * after a lost answer can't record it twice; a corrected input gets a new one. */
export function useSaveOnce() {
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  const request = useRef<{ input: string; id: string } | null>(null);
  const { run, error, clearError } = useAsyncError();
  async function save<Input, Result>(
    input: Input,
    send: (input: Input & { request_id: string }) => Promise<Result>
  ) {
    if (pending.current) return null;
    const text = JSON.stringify(input);
    if (request.current?.input !== text) request.current = { input: text, id: crypto.randomUUID() };
    const { id } = request.current;
    pending.current = true;
    setBusy(true);
    clearError();
    const result = await run(() => send({ ...input, request_id: id }), {
      fallback: "Couldn’t save this. Nothing was lost, so you can try again.",
      loginFrom: "/analytics",
    });
    pending.current = false;
    setBusy(false);
    return result;
  }
  return { save, busy, error, clearError };
}
