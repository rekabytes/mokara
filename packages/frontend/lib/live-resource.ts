import { atomWithRefresh, unwrap } from "jotai/utils";
import { normalizeError, type NormalizedError } from "@/lib/errors";

export type Loaded<T> = { data: T | null; error: NormalizedError | null };

/**
 * A server read that keeps showing its last result, while it refreshes and
 * when a refresh fails. Failures come back as values instead of throwing into
 * the render. `null` means the first answer hasn't arrived.
 */
export function liveResource<T>(load: (signal: AbortSignal) => Promise<T>) {
  let last: T | null = null;
  const base = atomWithRefresh(async (_get, { signal }): Promise<Loaded<T> | null> => {
    if (typeof window === "undefined") return null;
    try {
      last = await load(signal);
      return { data: last, error: null };
    } catch (error) {
      return { data: last, error: normalizeError(error) };
    }
  });
  return { base, view: unwrap(base, (previous) => previous ?? null) };
}
