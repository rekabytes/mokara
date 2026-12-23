"use client";
import { useEffect, useMemo, useRef } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useAtomValue, useSetAtom } from "jotai";
import { authReturnPath } from "@/lib/auth-return-path";
import { liveResource } from "@/lib/live-resource";

/** Reads from the server for as long as `load` stays the same function, so
 * wrap it in `useCallback`. A new `version` reads again and keeps showing what
 * is there meanwhile; `every` does that on a timer. */
export function useLive<T>(
  load: (signal: AbortSignal) => Promise<T>,
  { version, every }: { version?: string | number; every?: number | null } = {}
) {
  const resource = useMemo(() => liveResource(load), [load]);
  const loaded = useAtomValue(resource.view);
  const refresh = useSetAtom(resource.base);
  const router = useRouter(),
    path = usePathname();
  const seen = useRef(version);
  // The version comes from another server read, so a change is a signal from
  // outside this component.
  useEffect(() => {
    if (seen.current === version) return;
    seen.current = version;
    refresh();
  }, [version, refresh]);
  // Nothing pushes these reads to the browser, so the timer asks.
  useEffect(() => {
    if (!every) return;
    const timer = window.setInterval(() => refresh(), every);
    return () => window.clearInterval(timer);
  }, [every, refresh]);
  const signedOut = loaded?.error?.action === "redirect";
  // The router is outside React's render.
  useEffect(() => {
    if (signedOut) router.replace(`/login?from=${encodeURIComponent(authReturnPath(path))}`);
  }, [signedOut, router, path]);
  return {
    data: loaded?.data ?? null,
    error: signedOut ? null : (loaded?.error ?? null),
    /** The first answer hasn't arrived yet. */
    waiting: !loaded || signedOut,
    refresh,
  };
}
