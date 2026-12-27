"use client";

import type { WorkspaceKind } from "@mokara/shared/options";
import { useCallback, useEffect, useMemo } from "react";
import { atom, getDefaultStore, useAtom, useAtomValue } from "jotai";
import { api, type Team, type TeamWithRole } from "./api";
import { normalizeError, type NormalizedError } from "./errors";

// PRD-06 §8: the container list + which container is selected are shared
// global state → Jotai atoms, not per-page useState. One bootstrap load per
// app lifetime (module `booted` guard); pages read `useContainers()`.
// Default store everywhere (no <Provider> in this app).

export const containersAtom = atom<TeamWithRole[]>([]);
export const containersErrorAtom = atom<NormalizedError | null>(null);
export const selectedContainerIdAtom = atom<string | null>(null);

// Derived: explicit pick wins, else the newest container (list is ordered
// newest-first by the API). No effect mirrors this — it's computed on read.
// The "no pick" case almost never survives a bootstrap any more: load()
// restores the server-side last selection into the atom before anything
// reads this.
export const selectedContainerAtom = atom<TeamWithRole | null>((get) => {
  const list = get(containersAtom);
  const id = get(selectedContainerIdAtom);
  return list.find((t) => t.id === id) ?? list[0] ?? null;
});

/** Counts logo changes per workspace. The logo's address never changes, so
 * without this the browser keeps showing the old picture until a reload. */
export const logoVersionsAtom = atom<Partial<Record<string, number>>>({});

/** Put what the server answered after a logo change into every list and tile. */
export function setContainerLogo(team: Team) {
  const store = getDefaultStore();
  // A new address for a logo that is gone would only ask for a missing picture.
  if (team.has_logo) store.set(logoVersionsAtom, (old) => ({ ...old, [team.id]: Date.now() }));
  store.set(containersAtom, (old) =>
    old.map((row) => (row.id === team.id ? { ...row, has_logo: team.has_logo } : row))
  );
}

let booted = false;
let activeRead: AbortController | null = null;
let legacyWorkspace: Promise<{ team: Team }> | null = null;
let selectionWrite: Promise<void> = Promise.resolve();

export function useContainers() {
  const [containers, setContainers] = useAtom(containersAtom);
  const [error, setError] = useAtom(containersErrorAtom);
  const [selectedId, setSelectedId] = useAtom(selectedContainerIdAtom);
  const selected = useAtomValue(selectedContainerAtom);

  // Owner (2026-09-06): every explicit pick is stored server-side
  // (users.last_container_id) so a refresh — or a new tab, or another device
  // — restores "where you work" instead of falling back to the newest
  // workspace. Server state, not device storage: the cookie policy's "no
  // localStorage" promise stays literally true. Fire-and-forget — a failed
  // write only costs the next refresh its memory, never the current view.
  const selectContainer = useCallback(
    (id: string | null) => {
      setSelectedId(id);
      // Keep this tab's server preference writes in click order. A failed
      // best-effort preference write must not block the next selection.
      if (id)
        selectionWrite = selectionWrite.then(() => api.setLastContainer(id)).catch(() => undefined);
    },
    [setSelectedId]
  );

  const load = useCallback(async () => {
    activeRead?.abort();
    const controller = new AbortController();
    activeRead = controller;
    try {
      const { teams, last_container_id } = await api.listTeams(controller.signal);
      if (controller.signal.aborted) return;
      // Legacy fallback: accounts predating server-side signup workspaces.
      if (teams.length === 0) {
        // A refresh may supersede the reader, but not the already-started
        // legacy creation. Share that mutation so remount/retry cannot repeat it.
        if (!legacyWorkspace) {
          legacyWorkspace = api.createTeam({ name: "Personal", kind: "workspace" });
        }
        const pending = legacyWorkspace;
        let created: { team: Team };
        try {
          created = await pending;
        } finally {
          if (legacyWorkspace === pending) legacyWorkspace = null;
        }
        if (controller.signal.aborted) return;
        teams.push({ ...created.team, role: "owner" });
      }
      setContainers(teams);
      setError(null);
      // Restore the pick BEFORE anything reads the derived fallback, and only
      // when this session has no explicit choice yet. Written through the
      // default store (same idiom as lib/notifications.ts) so it neither
      // re-renders this hook's consumers twice nor echoes a PUT back for a
      // selection the server already knows.
      if (
        last_container_id &&
        teams.some((t) => t.id === last_container_id) &&
        !getDefaultStore().get(selectedContainerIdAtom)
      ) {
        getDefaultStore().set(selectedContainerIdAtom, last_container_id);
      }
    } catch (e) {
      if (!controller.signal.aborted) setError(normalizeError(e, "Failed to load your workspaces"));
    } finally {
      if (activeRead === controller) activeRead = null;
    }
  }, [setContainers, setError]);

  /** Create a container (switcher modal / teams-new page), then select it. */
  const create = useCallback(
    async (name: string, kind: WorkspaceKind): Promise<Team | null> => {
      try {
        const { team } = await api.createTeam({ name, kind });
        // An earlier list snapshot cannot erase this confirmed creation.
        activeRead?.abort();
        setContainers((prev) => [{ ...team, role: "owner" }, ...prev]);
        selectContainer(team.id);
        setError(null);
        return team;
      } catch (e) {
        setError(normalizeError(e, "Failed to create the container"));
        return null;
      }
    },
    [setContainers, selectContainer, setError]
  );

  // Bootstrap probe — same one-time-outside-React read as lib/session.ts.
  useEffect(() => {
    if (booted) return;
    booted = true;
    void load();
  }, [load]);

  // Memoised for the same reason as useSession(): consumers legitimately list
  // this object (or `load`) in a useCallback dep array, and a fresh identity
  // every render turns that into a refetch loop. `setSelectedId` keeps its
  // name at the call sites — it is now the persisting wrapper.
  return useMemo(
    () => ({
      containers,
      selected,
      selectedId,
      setSelectedId: selectContainer,
      error,
      load,
      create,
    }),
    [containers, selected, selectedId, selectContainer, error, load, create]
  );
}
