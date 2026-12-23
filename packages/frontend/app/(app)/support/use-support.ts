"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { useAsyncError } from "@/hooks/useAsyncError";
import { api, type TeamMember } from "@/lib/api";
import type { SupportOverview, SupportTicket } from "@/lib/support-types";
import {
  addOlderPage,
  mergeFirstPage,
  NO_TICKETS,
  type Tickets,
  type TicketView,
} from "./ticket-model";

const EVERY = 60_000;

export function useSupport(teamId: string) {
  const [overview, setOverview] = useState<SupportOverview | null>(null);
  const [members, setMembers] = useState<TeamMember[]>([]);
  const [tickets, setTickets] = useState<Tickets>(NO_TICKETS);
  /** When the list on screen was read; ages count from here. */
  const [readAt, setReadAt] = useState(0);
  const [failed, setFailed] = useState(false);
  const [revision, setRevision] = useState(0);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const older = useRef(false);
  const { run, error, clearError } = useAsyncError();
  const refresh = useCallback(() => setRevision((n) => n + 1), []);

  // Synchronize with the server's inbox. A newer read aborts this one, so an
  // answer from before a change can't undo it on screen.
  useEffect(() => {
    const controller = new AbortController(),
      { signal } = controller;
    void run(
      () =>
        Promise.all([
          api.supportSites(teamId, signal),
          api.supportTickets(teamId, "open", undefined, signal),
          api.supportTickets(teamId, "resolved", undefined, signal),
          api.getTeam(teamId, signal),
        ]),
      { signal, loginFrom: "/support" }
    ).then((result) => {
      if (signal.aborted) return;
      setFailed(!result);
      if (!result) return;
      const [sites, open, resolved, team] = result;
      setOverview(sites);
      setMembers(team.members);
      setTickets((old) => mergeFirstPage(mergeFirstPage(old, "open", open), "resolved", resolved));
      setReadAt(Date.now());
    });
    return () => controller.abort();
  }, [teamId, revision, run]);

  // Customers write while nobody touches this page. The clock and the window's
  // focus are outside React, and a hidden tab doesn't ask.
  useEffect(() => {
    const read = () => {
      if (document.visibilityState === "visible") refresh();
    };
    const timer = window.setInterval(read, EVERY);
    window.addEventListener("focus", read);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", read);
    };
  }, [refresh]);

  const update = useCallback((id: string, change: Partial<SupportTicket>) => {
    setTickets((old) => ({
      ...old,
      rows: old.rows.map((row) => (row.id === id ? { ...row, ...change } : row)),
    }));
  }, []);
  const loadOlder = async (view: TicketView) => {
    const cursor = tickets.cursors[view].next;
    if (!cursor || older.current) return;
    older.current = true;
    setLoadingOlder(true);
    const page = await run(() => api.supportTickets(teamId, view, cursor), {
      loginFrom: "/support",
    });
    if (page) setTickets((old) => addOlderPage(old, view, page));
    older.current = false;
    setLoadingOlder(false);
  };
  return {
    overview,
    members,
    tickets,
    readAt,
    failed,
    error,
    clearError,
    run,
    refresh,
    update,
    loadOlder,
    loadingOlder,
  };
}
