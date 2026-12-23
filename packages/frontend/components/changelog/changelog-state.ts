import { atom } from "jotai";
import {
  atomWithRefresh,
  atomWithStorage,
  createJSONStorage,
  loadable,
  unstable_withStorageValidator as withStorageValidator,
} from "jotai/utils";
import { api } from "@/lib/api";
import { isDismissedReleases, isReadReleases, type ReadReleases } from "@/lib/changelog";

export const releaseResourceAtom = atomWithRefresh(() =>
  typeof window === "undefined" ? Promise.resolve(null) : api.changelog()
);
export const releaseViewAtom = loadable(releaseResourceAtom);
export const releaseOpenAtom = atom(false);
const storage = createJSONStorage<unknown>(() => ({
  // An unavailable display preference falls back to an unread notice. Storage
  // writes still reject through useAsyncError, and atomWithStorage owns hydration.
  getItem: (key) => {
    try {
      return window.localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  setItem: (key, value) => window.localStorage.setItem(key, value),
  removeItem: (key) => window.localStorage.removeItem(key),
}));
/** The newest notice each account closed. */
export const dismissedReleaseAtom = atomWithStorage<Record<string, string>>(
  "mokara:release-notices",
  {},
  withStorageValidator(isDismissedReleases)(storage)
);
/** The releases each account opened. */
export const readReleasesAtom = atomWithStorage<Record<string, ReadReleases>>(
  "mokara:release-reads",
  {},
  withStorageValidator(isReadReleases)(storage)
);
