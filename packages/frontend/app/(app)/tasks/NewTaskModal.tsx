"use client";

import { bytesText } from "@mokara/shared/format";
import { FILES, TEXT } from "@mokara/shared/limits";
import { MenuItem, PropertyMenu } from "@/components/PropertyMenu";
import { LineIcon } from "@/components/LineIcon";
import { SizeSlider } from "@/components/SizeSlider";
import { useDialogFocus } from "@/hooks/use-dialog-focus";
import { containerMembersAtom } from "./board-model";

import { DatePicker } from "./DatePicker";

import { PlanNote } from "./PlanNote";
import { AssigneeMenu, KpiMenu, PriorityMenu, ProjectMenu, StatusMenu } from "./property-menus";
import type {
  BindingDraft,
  GitHubRepository,
  Kpi,
  Project,
  TaskPriority,
  TaskStatus,
} from "@/lib/api";
import { cn } from "@/lib/cn";
import { backdropVariants, sheetVariants } from "@/lib/motion";
import { motion } from "framer-motion";
import { useAtomValue } from "jotai";
import { useRef, useState, type FormEvent, type KeyboardEvent } from "react";
// The new-task form: title (the only required field), description, the
// properties, the size (which suggests a due date), the steps builder, files and an optional GitHub issue.
//
// Rules that live here: the submit handler calls `e.preventDefault()` as its
// FIRST statement, then creates the task and only then uploads attachments.
// Without it the browser navigates after the first `await` and the task lands on
// the board while its files never upload (the 2026-09-05 bug). The draft is
// seeded in the open handler and never mirrored in an effect. The card carries
// NO `initial`/`animate` of its own: it inherits the scrim's variant labels.
// Steps and files are creation-time only; the task panel shows them read-only.

/** Start counting out loud only when the limit is close. */
const TITLE_NEAR = TEXT.taskTitle - 50;

export function NewTaskModal({
  workspaceName,
  title,
  setTitle,
  description,
  setDescription,
  priority,
  setPriority,
  status,
  setStatus,
  size,
  setSize,
  startDate,
  setStartDate,
  dueDate,
  setDueDate,
  ownDueDate,
  followSize,
  projects,
  kpis,
  projectId,
  setProjectId,
  kpiBindings,
  setKpiBindings,
  assigneeId,
  setAssigneeId,
  currentUserId,
  subtasks,
  setSubtasks,
  files,
  setFiles,
  githubRepositories,
  publishToGitHub,
  setPublishToGitHub,
  githubRepositoryId,
  setGitHubRepositoryId,
  creating,
  onSubmit,
  onClose,
  onKeyDown,
}: {
  workspaceName: string;
  title: string;
  setTitle: (s: string) => void;
  description: string;
  setDescription: (s: string) => void;
  priority: TaskPriority;
  setPriority: (p: TaskPriority) => void;
  status: TaskStatus;
  setStatus: (s: TaskStatus) => void;
  size: number | null;
  setSize: (size: number | null) => void;
  startDate: string | null;
  setStartDate: (iso: string | null) => void;
  dueDate: string | null;
  setDueDate: (iso: string | null) => void;
  /** Someone picked the due date, so the size no longer sets it. */
  ownDueDate: boolean;
  /** Take the suggested due date and let the size set it again. */
  followSize: (due: string) => void;
  projects: Project[];
  kpis: Kpi[];
  projectId: string | null;
  setProjectId: (id: string | null) => void;
  kpiBindings: BindingDraft[];
  setKpiBindings: (b: BindingDraft[]) => void;
  // PRD-10: assignee at creation, offered from the shared members atom.
  assigneeId: string | null;
  setAssigneeId: (id: string | null) => void;
  currentUserId: string | null;
  // PRD-11: steps and files exist only at creation — drafted here, uploaded
  // after the task exists.
  subtasks: string[];
  setSubtasks: (steps: string[]) => void;
  files: File[];
  setFiles: (f: File[]) => void;
  githubRepositories: GitHubRepository[];
  publishToGitHub: boolean;
  setPublishToGitHub: (value: boolean) => void;
  githubRepositoryId: string | null;
  setGitHubRepositoryId: (id: string | null) => void;
  creating: boolean;
  onSubmit: (e: FormEvent) => void;
  onClose: () => void;
  onKeyDown: (e: KeyboardEvent<HTMLDivElement>) => void;
}) {
  // Local draft for the step input; the committed list is the parent's state.
  const [stepDraft, setStepDraft] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const stepRef = useRef<HTMLInputElement>(null);
  const submitRef = useRef<HTMLButtonElement>(null);
  // PRD-10: assignee at creation. Members come from the shared container atom
  // (page-level fetch) — the modal runs no fetch of its own.
  const members = useAtomValue(containerMembersAtom);
  const assigneeMember = members.find((m) => m.user_id === assigneeId) ?? null;

  const titleLength = title.trim().length;
  const descriptionLength = description.trim().length;
  const titleOver = titleLength > TEXT.taskTitle;
  const descriptionOver = descriptionLength > TEXT.taskDescription;
  const descriptionNear = descriptionLength > TEXT.taskDescription * 0.9;
  const repository =
    githubRepositories.find((r) => r.id === githubRepositoryId) ?? githubRepositories[0];

  const modalFocus = useDialogFocus();
  function commitStep() {
    const step = stepDraft.trim();
    if (!step) return;
    setSubtasks([...subtasks, step]);
    setStepDraft("");
  }

  function attach(picked: FileList | null) {
    if (picked && picked.length > 0) setFiles([...files, ...Array.from(picked)]);
  }

  return (
    <motion.div
      ref={modalFocus}
      data-focus-scope
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-labelledby="new-task-title"
      variants={backdropVariants}
      initial="hidden"
      animate="visible"
      exit="exit"
      onKeyDown={onKeyDown}
      className="new-task"
    >
      <button
        type="button"
        tabIndex={-1}
        aria-label="Close"
        onClick={onClose}
        className="new-task-scrim"
      />
      <motion.form
        variants={sheetVariants}
        onSubmit={onSubmit}
        onKeyDown={(event) => {
          if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
            event.preventDefault();
            submitRef.current?.click();
          }
        }}
        className="new-task-card"
      >
        <header className="new-task-top">
          <h2 id="new-task-title">New task</h2>
          {workspaceName && <span>in {workspaceName}</span>}
          <button type="button" onClick={onClose} aria-label="Close" className="app-icon-button">
            <LineIcon name="close" size={18} weight={2} />
          </button>
        </header>

        <fieldset disabled={creating} aria-busy={creating} className="new-task-body">
          {/* PRD-13: one target for both fields, typable during its step. */}
          <div data-tour="task-fields">
            <textarea
              data-autofocus
              rows={1}
              value={title}
              // A title is one line of text that wraps, so a pasted line break
              // becomes a space and Enter creates the task.
              onChange={(e) => setTitle(e.target.value.replace(/\s*\n\s*/g, " "))}
              onKeyDown={(e) => {
                if (e.key !== "Enter" || e.nativeEvent.isComposing) return;
                e.preventDefault();
                e.stopPropagation();
                submitRef.current?.click();
              }}
              aria-label="Task title"
              placeholder="What needs to be done?"
              aria-describedby={titleLength > TITLE_NEAR ? "new-task-title-limit" : undefined}
              aria-invalid={titleOver}
              className="new-task-title"
            />
            {titleLength > TITLE_NEAR && (
              <p
                id="new-task-title-limit"
                role="status"
                className={cn("task-limit", titleOver && "is-late")}
              >
                {titleLength} of {TEXT.taskTitle} characters
              </p>
            )}
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              aria-label="Description"
              placeholder="Add a description"
              aria-describedby={descriptionNear ? "new-task-description-limit" : undefined}
              aria-invalid={descriptionOver}
              className="new-task-description"
            />
            {descriptionNear && (
              <p
                id="new-task-description-limit"
                role="status"
                className={cn("task-limit", descriptionOver && "is-late")}
              >
                {descriptionLength.toLocaleString()} of {TEXT.taskDescription.toLocaleString()}{" "}
                characters
              </p>
            )}
          </div>

          <div className="new-task-chips" data-tour="task-chips">
            <StatusMenu look="chip" value={status} onChange={setStatus} />
            <PriorityMenu look="chip" value={priority} onChange={setPriority} />
            <DatePicker kind="start" look="chip" value={startDate} onChange={setStartDate} />
            <DatePicker look="chip" value={dueDate} onChange={setDueDate} />
            <AssigneeMenu
              look="chip"
              members={members}
              value={
                assigneeMember
                  ? {
                      id: assigneeMember.user_id,
                      username: assigneeMember.username,
                      display_name: assigneeMember.display_name,
                    }
                  : null
              }
              currentUserId={currentUserId}
              onChange={setAssigneeId}
            />
            <ProjectMenu
              look="chip"
              projects={projects}
              value={projectId}
              onChange={setProjectId}
            />
            {/* kpis arrive pre-filtered to the actor's own: binding is personal. */}
            <KpiMenu look="chip" kpis={kpis} value={kpiBindings} onChange={setKpiBindings} />
          </div>

          <section className="task-section">
            <h3>
              Size<span>Optional</span>
              {size !== null && (
                <button
                  type="button"
                  className="task-link size-clear"
                  onClick={() => setSize(null)}
                >
                  Clear
                </button>
              )}
            </h3>
            <SizeSlider value={size} onChange={setSize} />
            <p className="size-note" role="status">
              <PlanNote
                size={size}
                start={startDate}
                due={dueDate}
                own={ownDueDate}
                onUse={followSize}
              />
            </p>
          </section>

          <section className="task-section" data-tour="task-steps">
            <h3>Checklist</h3>
            {subtasks.length > 0 && (
              <ul className="new-task-steps">
                {subtasks.map((step, i) => (
                  <li key={`${step}-${i}`}>
                    <span className="check-box" aria-hidden="true" />
                    <span>{step}</span>
                    <button
                      type="button"
                      aria-label={`Remove step ${i + 1}`}
                      onClick={() => setSubtasks(subtasks.filter((_, j) => j !== i))}
                      className="new-task-remove"
                    >
                      <LineIcon name="close" size={14} weight={2} />
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <div className="new-task-step">
              <button
                type="button"
                aria-label="Add step"
                onClick={() => {
                  commitStep();
                  stepRef.current?.focus();
                }}
              >
                <LineIcon name="plus" weight={2.2} />
              </button>
              <input
                ref={stepRef}
                type="text"
                value={stepDraft}
                onChange={(e) => setStepDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key !== "Enter" || e.metaKey || e.ctrlKey) return;
                  e.preventDefault();
                  commitStep();
                }}
                placeholder="Add a step"
                maxLength={TEXT.step}
                autoComplete="off"
                aria-label="New step"
              />
            </div>
          </section>

          {repository && (
            <section className="task-section">
              <button
                type="button"
                role="switch"
                aria-checked={publishToGitHub}
                onClick={() => {
                  setPublishToGitHub(!publishToGitHub);
                  setGitHubRepositoryId(publishToGitHub ? null : repository.id);
                }}
                className="app-switch"
              >
                <span>
                  <strong>Create a GitHub issue</strong>
                  <small>Sends the title, description and details to GitHub</small>
                </span>
                <i />
              </button>
              {publishToGitHub && (
                <PropertyMenu
                  look="pick"
                  label="Repository"
                  size="wide"
                  value={
                    <>
                      <span>{repository.full_name}</span>
                      <LineIcon name="chevron" size={14} weight={2.2} />
                    </>
                  }
                >
                  {githubRepositories.map((r) => (
                    <MenuItem
                      key={r.id}
                      selected={r.id === repository.id}
                      note={r.private ? "Private" : undefined}
                      onClick={() => setGitHubRepositoryId(r.id)}
                    >
                      {r.full_name}
                    </MenuItem>
                  ))}
                </PropertyMenu>
              )}
            </section>
          )}

          {files.length > 0 && (
            <ul className="new-task-files" aria-label="Files">
              {files.map((f, i) => (
                <li key={`${f.name}-${i}`}>
                  <LineIcon name="paperclip" size={15} />
                  <span>{f.name}</span>
                  <button
                    type="button"
                    aria-label={`Remove ${f.name}`}
                    onClick={() => setFiles(files.filter((_, j) => j !== i))}
                    className="new-task-remove"
                  >
                    <LineIcon name="close" size={13} weight={2} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </fieldset>

        <footer className="new-task-foot">
          {/* PRD-11: files exist only at creation; the route accepts images and
              PDFs only. */}
          <button
            type="button"
            data-tour="task-attach"
            disabled={creating}
            onClick={() => fileRef.current?.click()}
            aria-label="Attach image or PDF"
            title={`Images: up to ${bytesText(FILES.taskImageBytes)} each. PDFs: your workspace owner’s plan limit.`}
            className="new-task-attach"
          >
            <LineIcon name="paperclip" size={17} />
            <span>Attach image or PDF</span>
          </button>
          <input
            ref={fileRef}
            type="file"
            multiple
            accept="image/png,image/jpeg,image/gif,image/webp,application/pdf"
            className="hidden"
            onChange={(e) => {
              attach(e.target.files);
              e.target.value = "";
            }}
          />
          <button
            type="button"
            disabled={creating}
            onClick={onClose}
            className="app-button is-quiet"
          >
            Cancel
          </button>
          <button
            ref={submitRef}
            type="submit"
            data-tour="task-submit"
            className="app-button"
            disabled={!titleLength || creating || titleOver || descriptionOver}
          >
            {creating ? "Creating…" : "Create task"}
          </button>
        </footer>
      </motion.form>
    </motion.div>
  );
}
