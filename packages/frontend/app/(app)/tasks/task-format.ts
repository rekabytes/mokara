// Pure helpers for the tasks route: date/byte/id formatting, the comment "was edited" test, the attachment image test, and the SSE
// board-event payload guard.
//
// No React, no DOM, no Jotai — so every one of these can be asserted in a
// one-shot script instead of only in a browser. Date math anchors on LOCAL
// midnight (`new Date(y, m, d)` / setHours(0,0,0,0)); never derive a day index
// from a live timestamp or an `.toISOString()` round-trip.

import { taskSchema } from "@/lib/api-validation";
import type { Comment, Task } from "@/lib/api";

/** SSE uses the same task contract as REST; reject an invalid frame whole. */
export function asBoardTask(v: unknown): Task | null {
  const result = taskSchema.safeParse(v);
  return result.success ? result.data : null;
}

export { dueDay, dueText, isClosed, isThisWeek, isToday } from "@/lib/due-date";

export function shortId(t: Task): string {
  return t.id.replace(/-/g, "").slice(0, 6).toUpperCase();
}

export function wasEdited(c: Comment): boolean {
  return Math.abs(Date.parse(c.updated_at) - Date.parse(c.created_at)) > 1000;
}
