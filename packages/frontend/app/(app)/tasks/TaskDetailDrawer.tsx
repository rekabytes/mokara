"use client";
import { MenuAction, PropertyMenu } from "@/components/PropertyMenu";
import { LineIcon } from "@/components/LineIcon";
import { AgentExecutionPanel } from "./AgentExecutionPanel";

import { useDialogFocus } from "@/hooks/use-dialog-focus";
import { AttachmentsSection } from "./AttachmentsSection";
import { containerMembersAtom } from "./board-model";

import { CommentsSection } from "./CommentsSection";
import { DescriptionField } from "./DescriptionField";
import { TASK_TITLE_MAX_CHARACTERS } from "./task-content";
import { DatePicker } from "./DatePicker";

import { TaskPlanNote } from "./TaskPlanNote";
import {
  AssigneeMenu,
  KpiMenu,
  PriorityMenu,
  ProjectMenu,
  SizeMenu,
  StatusMenu,
} from "./property-menus";
import { SubtasksSection } from "./SubtasksSection";
import { isClosed, shortId } from "./task-format";
import {
  type BindingDraft,
  type Kpi,
  type Project,
  type Task,
  type TaskPatch,
  type User,
} from "@/lib/api";
import { ERROR_RULES } from "@/lib/errors";
import Link from "next/link";
import { useEffect, useState, type KeyboardEvent } from "react";

import { useAtomValue } from "jotai";
// The task panel: title, description, files, every property, checklist, agent
// work and comments, with the comment box fixed to the bottom.
//
// Rules that live here: page.tsx owns the wrapper that slides in and its width.
// Read-only by design where the form is the builder: steps and files are
// creation-time affordances in the UI (the API still accepts later uploads),
// and sections hide when empty. Clearing a due date sends `null`, never
// `undefined`: JSON.stringify drops the latter.

export function TaskDetailDrawer({
  task,
  currentUser,
  projects,
  kpis,
  onAgentChange,
  onClose,
  onUpdate,
  onSetKpis,
  onToggleFlag,
  onRetryGitHub,
  onDelete,
}: {
  task: Task;
  currentUser: User | null;
  projects: Project[];
  kpis: Kpi[];
  onAgentChange: (detail: import("@/lib/agent-execution").AgentDetail) => void;
  onClose: () => void;
  onUpdate: (patch: TaskPatch) => void;
  onSetKpis: (bindings: BindingDraft[]) => void;
  onToggleFlag: () => void;
  onRetryGitHub: () => void;
  onDelete: () => void;
}) {
  // ---- Title rename (double-click in drawer) ----
  // `titleEditing` is the only state here; the read-only branch renders
  // `task.title` and `startRename()` seeds the draft on the way in. The mirror
  // effect that used to copy `task.title` into `titleDraft` therefore only ever
  // ran while the draft was invisible — it was a useState->useState chain, not
  // a sync with anything outside React.
  const detailFocus = useDialogFocus({ mediaQuery: "(max-width: 800px)" });
  const [titleEditing, setTitleEditing] = useState(false);
  const [titleDraft, setTitleDraft] = useState(task.title);

  // ---- PRD-10/11: container members, read from the shared atom — the page
  // effect keeps the current container's list warm; the drawer manages no
  // member state of its own.
  const members = useAtomValue(containerMembersAtom);

  // ---- Due date: read straight off the task, persisted via PATCH on every
  //      change. DatePicker is fully controlled by `task.due_date`, so a
  //      server-side change lands on the chip with no mirroring (and no local
  //      copy to fall out of step). The start date is only the plan: work
  //      starts when the status moves to in_progress. ----

  // ---- Global ESC closes the drawer, but only when no input/textarea is
  //      focused — inputs handle their own ESC semantics locally. A document
  //      keydown listener is outside React, so this effect stays. ----
  useEffect(() => {
    function onKey(e: globalThis.KeyboardEvent) {
      if (e.key !== "Escape" || e.defaultPrevented) return;
      // A higher overlay/menu owns Escape; never close the task behind it.
      if (
        document.querySelector("[data-focus-scope]:not([data-task-detail]), [data-dropdown-menu]")
      )
        return;
      const active = document.activeElement;
      if (
        active &&
        (active.tagName === "INPUT" ||
          active.tagName === "TEXTAREA" ||
          // instanceof, not `as HTMLElement`: activeElement can be a node where
          // the cast would simply lie about isContentEditable existing.
          (active instanceof HTMLElement && active.isContentEditable))
      ) {
        return;
      }
      onClose();
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  const own = kpis.filter((k) => k.owner_id === currentUser?.id);
  const isOwn = (kpiId: string) => own.some((k) => k.id === kpiId);
  // Changing the dates by hand settles an agent's suggestion.
  const accepted = task.size_reason ? { size_reason: null } : {};
  const titleLength = titleDraft.trim().length;

  function startRename() {
    setTitleDraft(task.title);
    setTitleEditing(true);
  }

  function commitRename() {
    if (titleDraft.trim().length > TASK_TITLE_MAX_CHARACTERS) return;
    setTitleEditing(false);
    const t = titleDraft.trim();
    if (!t || t === task.title) {
      setTitleDraft(task.title);
      return;
    }
    onUpdate({ title: t });
  }

  function cancelRename() {
    setTitleDraft(task.title);
    setTitleEditing(false);
  }

  function onTitleKey(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter") {
      e.preventDefault();
      commitRename();
    } else if (e.key === "Escape") {
      e.preventDefault();
      cancelRename();
    }
  }

  return (
    <aside
      ref={detailFocus}
      data-focus-scope
      data-task-detail
      tabIndex={-1}
      role="complementary"
      aria-label="Task detail"
      className="work-detail"
    >
      <div className="work-detail-top">
        <span className="work-detail-id">{shortId(task)}</span>
        {/* Delete has no confirmation, so it sits behind this menu. */}
        <PropertyMenu
          look="icon"
          label="Task actions"
          kind="form"
          size="narrow"
          tour="drawer-more"
          value={<LineIcon name="dots" size={20} weight={3} />}
        >
          {/* POST /tasks/:id/flag: PATCH is .strict() and rejects `flagged`. */}
          <MenuAction onClick={onToggleFlag}>
            <LineIcon name="flag" />
            {task.flagged ? "Remove flag" : "Flag"}
          </MenuAction>
          <hr />
          <MenuAction danger onClick={onDelete}>
            <LineIcon name="trash" />
            Delete
          </MenuAction>
        </PropertyMenu>
        <button type="button" aria-label="Close task" onClick={onClose} className="app-icon-button">
          <LineIcon name="close" size={18} weight={2} />
        </button>
      </div>

      <div className="work-detail-body">
        {titleEditing ? (
          <>
            <input
              autoFocus
              onFocus={(event) => event.currentTarget.select()}
              value={titleDraft}
              onChange={(e) => setTitleDraft(e.target.value)}
              aria-label="Task title"
              aria-describedby={titleLength > 450 ? "task-title-limit" : undefined}
              aria-invalid={titleLength > TASK_TITLE_MAX_CHARACTERS}
              onBlur={commitRename}
              onKeyDown={onTitleKey}
              className="task-title-input"
            />
            {titleLength > 450 && (
              <p id="task-title-limit" role="status" className="task-limit">
                {titleLength} of {TASK_TITLE_MAX_CHARACTERS} characters
              </p>
            )}
          </>
        ) : (
          <h2
            data-tour="drawer-title"
            onDoubleClick={startRename}
            tabIndex={0}
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                startRename();
              }
            }}
            title="Double-click or press Enter to rename"
            className="task-title"
          >
            {task.title}
          </h2>
        )}

        {/* Click to edit. Both render branches carry the same tour target
            (PRD-13): only one is ever on screen, and the edit box must be
            frameable too. */}
        <DescriptionField
          value={task.description ?? ""}
          onSave={(text) => {
            const trimmed = text.trim();
            if (trimmed === (task.description ?? "")) return;
            onUpdate({ description: trimmed || null });
          }}
        />
        <AttachmentsSection key={`files-${task.id}`} taskId={task.id} currentUser={currentUser} />

        <dl className="app-props" data-tour="drawer-chips">
          <dt>Status</dt>
          <dd>
            <StatusMenu
              look="row"
              value={task.status}
              onChange={(status) => onUpdate({ status })}
            />
          </dd>
          <dt>Priority</dt>
          <dd>
            <PriorityMenu
              look="row"
              value={task.priority}
              onChange={(priority) => onUpdate({ priority })}
            />
          </dd>
          <dt>Size</dt>
          <dd>
            <SizeMenu look="row" value={task.size} onChange={(size) => onUpdate({ size })} />
          </dd>
          <dt>Start</dt>
          <dd>
            <DatePicker
              kind="start"
              look="row"
              value={task.start_date}
              onChange={(start_date) => onUpdate({ start_date, ...accepted })}
            />
          </dd>
          <dt>Due</dt>
          <dd>
            <DatePicker
              look="row"
              value={task.due_date ?? null}
              closed={isClosed(task)}
              onChange={(due_date) => onUpdate({ due_date, ...accepted })}
            />
          </dd>
          <dt>Assignee</dt>
          <dd>
            <AssigneeMenu
              look="row"
              members={members}
              value={task.assignee}
              currentUserId={currentUser?.id ?? null}
              onChange={(assignee_id) => onUpdate({ assignee_id })}
            />
          </dd>
          <dt>Project</dt>
          <dd>
            <ProjectMenu
              look="row"
              projects={projects}
              value={task.project_id}
              onChange={(project_id) => onUpdate({ project_id })}
            />
          </dd>
          <dt>KPIs</dt>
          <dd>
            <KpiMenu
              look="row"
              kpis={own}
              value={task.kpis
                .filter((b) => isOwn(b.kpi_id))
                .map((b) => ({ kpi_id: b.kpi_id, weight: b.weight }))}
              others={task.kpis.filter((b) => !isOwn(b.kpi_id))}
              onChange={onSetKpis}
            />
          </dd>
          {task.creator && (
            <>
              <dt>Created by</dt>
              <dd className="app-prop-text">
                {task.creator.display_name || task.creator.username}
                {task.creator.id === currentUser?.id ? " (you)" : ""}
              </dd>
            </>
          )}
        </dl>
        <TaskPlanNote task={task} onUpdate={onUpdate} />

        {task.github_issue && (
          <section className="task-section" aria-label="GitHub issue">
            <div className="flex items-center gap-2">
              {task.github_issue.status === "linked" && task.github_issue.issue_url ? (
                <a
                  href={task.github_issue.issue_url}
                  target="_blank"
                  rel="noreferrer"
                  className="min-w-0 truncate font-semibold text-[var(--color-accent)] hover:underline"
                >
                  {task.github_issue.repository_full_name}#{task.github_issue.issue_number}
                </a>
              ) : (
                <span className="min-w-0 flex-1 truncate text-[var(--color-ink-muted)]">
                  GitHub issue{" "}
                  {task.github_issue.status === "creating" ? "is publishing" : "failed"}
                  {` · ${task.github_issue.repository_full_name}`}
                </span>
              )}
              {task.github_issue.status === "failed" &&
                task.github_issue.created_by_user_id === currentUser?.id && (
                  <button type="button" onClick={onRetryGitHub} className="app-button is-quiet">
                    Retry
                  </button>
                )}
            </div>
            {task.github_issue.status === "linked" && (
              <div className="mt-1.5 text-[0.9rem] text-[var(--color-ink-muted)]">
                <p className="m-0" role="status">
                  {task.github_issue.sync_status === "pending"
                    ? "Syncing GitHub status…"
                    : task.github_issue.sync_status === "failed" ||
                        task.github_issue.sync_status === "paused"
                      ? (ERROR_RULES[task.github_issue.sync_error_code ?? ""]?.message ??
                        "GitHub status sync needs attention.")
                      : "With webhooks enabled, closing the issue or a linked PR completes this task. Reopening either moves it to In progress."}
                </p>
                {(task.github_issue.sync_status === "failed" ||
                  task.github_issue.sync_status === "paused") && (
                  <div className="mt-1 flex items-center gap-3">
                    {task.github_issue.sync_status === "failed" && (
                      <button
                        type="button"
                        onClick={onRetryGitHub}
                        className="font-semibold text-[var(--color-accent)] hover:underline"
                      >
                        Retry sync
                      </button>
                    )}
                    <Link
                      href="/settings#github"
                      className="font-semibold text-[var(--color-accent)] hover:underline"
                    >
                      GitHub settings
                    </Link>
                  </div>
                )}
                <p className="mb-0 mt-1">
                  Start work with branch <code>issue-{task.github_issue.issue_number}-name</code> or
                  a PR linked with <code>Closes #{task.github_issue.issue_number}</code>.
                </p>
              </div>
            )}
          </section>
        )}

        {/* `key` remounts each section per task, so seeded lists and drafts
            can never bleed from one task to the next. */}
        <SubtasksSection key={`steps-${task.id}`} task={task} />
        <AgentExecutionPanel key={`agent-${task.id}`} task={task} onChange={onAgentChange} />
        <CommentsSection key={`comments-${task.id}`} taskId={task.id} currentUser={currentUser} />
      </div>
    </aside>
  );
}
