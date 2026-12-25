"use client";

import { LineIcon } from "@/components/LineIcon";
import "./tasks.css";
import "./task-content.css";

import { useState, useMemo } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useAtom } from "jotai";
import { GROUPS, GROUP_IDS, PRIORITY_RANK } from "./board-model";
import { isClosed, isThisWeek, isToday } from "./task-format";
import type { Task } from "@/lib/api";
import { useAsyncError } from "@/hooks/useAsyncError";
import { useContainers } from "@/lib/containers";
import { useTaskMutations } from "./use-task-mutations";
import { useTaskBoard } from "./use-task-board";
import { useTaskRepositories } from "./use-task-repositories";
import { useTaskMembers } from "./use-task-members";
import { useContainerMeta } from "@/lib/meta";
import { useSession } from "@/lib/session";
import { taskFilterAtom, taskSortAtom, useCollapsedGroups, type GroupId } from "./task-view";
import type { TourProgress } from "@/lib/onboarding";
import { DUR, snap, noMotion, taskPanelVariants } from "@/lib/motion";
import { TaskLights } from "@/components/christmas/Lights";
import { isChristmas } from "@/lib/christmas";
import { ErrorBanner } from "@/components/ErrorBanner";
import { PageHeader } from "@/components/PageHeader";
import { TourOverlay } from "./TourOverlay";
import { NewTaskModal } from "./NewTaskModal";
import { TaskDetailDrawer } from "./TaskDetailDrawer";
import { BoardToolbar, TaskBoard } from "./Board";
import { useNewTaskDraft } from "./use-new-task-draft";

export default function TasksPage() {
  const reduced = useReducedMotion();
  const session = useSession();
  // Owner rule (2026-09-05): KPI binding is personal — the chip only offers the
  // signed-in user's own KPIs, on both the modal and the drawer.
  const currentUserId = session.status === "authed" ? session.user.id : null;

  // PRD-06: the container comes from the global switcher atoms — no boot
  // fetch/effect here anymore. Containers failing is a boot-level error.
  const { selected, error: bootError } = useContainers();
  const teamId = selected?.id ?? null;
  const {
    projects,
    kpis: containerKpis,
    error: metaError,
    refresh: refreshMeta,
  } = useContainerMeta(selected?.id ?? null);
  const { error, setError, run } = useAsyncError();
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [freshId, setFreshId] = useState<string | null>(null);
  // Each run of the walkthrough is a new mount, so it always starts at the top.
  const [tourRun, setTourRun] = useState(0);
  const { tasks, setTasks, loading, boardReady } = useTaskBoard({
    teamId,
    run,
    setError,
    setSelectedTaskId,
  });
  const { githubRepositories, githubError, loadGitHub } = useTaskRepositories();
  const { membersError, loadMembers } = useTaskMembers(teamId);
  // View preferences live in Jotai (task-view.ts), so they survive a trip
  // to /teams/x and back instead of resetting on every mount.
  const [filter, setFilter] = useAtom(taskFilterAtom);
  const [sort, setSort] = useAtom(taskSortAtom);
  const { collapsed, toggleGroup } = useCollapsedGroups();
  const {
    modalOpen,
    newTitle,
    setNewTitle,
    newDescription,
    setNewDescription,
    newPriority,
    setNewPriority,
    newStatus,
    setNewStatus,
    newSize,
    setNewSize,
    newStartDate,
    setNewStartDate,
    newDueDate,
    setNewDueDate,
    ownDueDate,
    followSize,
    newProjectId,
    setNewProjectId,
    newKpis,
    setNewKpis,
    newAssigneeId,
    setNewAssigneeId,
    newSubtasks,
    setNewSubtasks,
    newFiles,
    setNewFiles,
    publishToGitHub,
    setPublishToGitHub,
    githubRepositoryId,
    setGitHubRepositoryId,
    creating,
    createTaskFromModal,
    openModal,
    resetAndCloseModal,
    onModalKey,
  } = useNewTaskDraft({
    teamId,
    run,
    setTasks,
    onCreated: (id) => {
      setFreshId(id);
      // The new task has to be on screen, whatever was being looked at.
      setFilter("active");
    },
  });

  const { toggleTask, toggleFlag, removeTask, updateTaskField, setTaskKpis, retryGitHubIssue } =
    useTaskMutations({ teamId, setTasks, setSelectedTaskId, run });

  function openTask(id: string) {
    setSelectedTaskId(id);
  }

  function closeDrawer() {
    setSelectedTaskId(null);
  }

  const selectedTask = useMemo(
    () => (selectedTaskId ? (tasks.find((t) => t.id === selectedTaskId) ?? null) : null),
    [selectedTaskId, tasks]
  );

  const visibleByGroup = useMemo(() => {
    const buckets: Record<GroupId, Task[]> = { todo: [], in_progress: [], done: [], canceled: [] };
    let filtered = tasks;
    if (filter === "active") {
      filtered = filtered.filter((t) => !isClosed(t));
    } else if (filter === "today") {
      filtered = filtered.filter((t) => t.due_date && isToday(t.due_date));
    } else if (filter === "week") {
      filtered = filtered.filter((t) => t.due_date && isThisWeek(t.due_date));
    } else if (filter === "done") {
      filtered = filtered.filter((t) => t.status === "done");
    }
    for (const t of filtered) {
      buckets[t.status].push(t);
    }
    if (sort === "priority") {
      for (const k of GROUP_IDS) {
        buckets[k] = [...buckets[k]].sort(
          (a, b) => PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority]
        );
      }
    } else if (sort === "size") {
      for (const k of GROUP_IDS) {
        buckets[k] = [...buckets[k]].sort((a, b) => (a.size ?? 9) - (b.size ?? 9));
      }
    } else if (sort === "due") {
      for (const k of GROUP_IDS) {
        buckets[k] = [...buckets[k]].sort((a, b) => {
          if (!a.due_date && !b.due_date) return 0;
          if (!a.due_date) return 1;
          if (!b.due_date) return -1;
          return a.due_date.localeCompare(b.due_date);
        });
      }
    }
    return buckets;
  }, [tasks, filter, sort]);

  const visibleGroups = useMemo(() => {
    if (filter === "active") return GROUPS.filter((g) => g.id !== "done");
    if (filter === "done") return GROUPS.filter((g) => g.id === "done");
    return GROUPS;
  }, [filter]);

  const totalTasks = tasks.length;
  const totalVisible = useMemo(
    () => Object.values(visibleByGroup).reduce((acc, list) => acc + list.length, 0),
    [visibleByGroup]
  );

  // PRD-13: the walkthrough's only window into the app — everything the steps
  // wait on (the form opened, a task exists, a drawer is open) is state this
  // page already owns. Memoised so the overlay's advance effect re-runs when
  // the FACTS change, not on every keystroke in a form field.
  const tourProgress = useMemo<TourProgress>(
    () => ({
      taskCount: totalTasks,
      modalOpen,
      taskOpen: selectedTaskId !== null,
    }),
    [totalTasks, modalOpen, selectedTaskId]
  );

  const ready = teamId !== null && !loading;
  const openCount = tasks.filter((t) => !isClosed(t)).length;
  const doneCount = tasks.filter((t) => t.status === "done").length;
  const festive = isChristmas() && ready && openCount + doneCount > 0;

  return (
    // The sheet in AppShell is the size of the window, and this page fills it:
    // the list and the panel each scroll on their own, never the page.
    <div className="work-page">
      <section className="work-list" aria-label="Task list">
        <div className="work-head">
          <PageHeader
            note={ready && totalTasks > 0 ? `${openCount} open` : undefined}
            ornament={festive && <TaskLights total={openCount + doneCount} done={doneCount} />}
            actions={
              <button
                type="button"
                onClick={openModal}
                disabled={!ready}
                aria-label="New task"
                data-tour="create-task"
                className="app-button task-new"
              >
                <LineIcon name="plus" weight={2.4} />
                <span>New task</span>
              </button>
            }
          >
            Tasks
          </PageHeader>
          <BoardToolbar filter={filter} setFilter={setFilter} sort={sort} setSort={setSort} />
          <ErrorBanner className="mt-3" message={bootError?.message} />
          <ErrorBanner className="mt-3" message={error?.message} />
          {membersError && (
            <div className="mt-3">
              <ErrorBanner message={membersError.message} />
              <button
                type="button"
                className="btn-base btn-ghost mt-2"
                onClick={() => void loadMembers()}
              >
                Retry members
              </button>
            </div>
          )}
          {githubError && (
            <div className="mt-3">
              <ErrorBanner message={githubError.message} />
              <button
                type="button"
                className="btn-base btn-ghost mt-2"
                onClick={() => void loadGitHub()}
              >
                Retry repositories
              </button>
            </div>
          )}
          {metaError && (
            <div className="mt-3">
              <ErrorBanner message={metaError.message} />
              <button
                type="button"
                className="btn-base btn-ghost mt-2"
                onClick={() => void refreshMeta()}
              >
                Retry projects &amp; KPIs
              </button>
            </div>
          )}
        </div>
        {!bootError && (
          <TaskBoard
            ready={ready}
            totalTasks={totalTasks}
            totalVisible={totalVisible}
            filter={filter}
            allLit={festive && openCount === 0}
            visibleGroups={visibleGroups}
            visibleByGroup={visibleByGroup}
            collapsed={collapsed}
            toggleGroup={toggleGroup}
            projects={projects}
            selectedId={selectedTaskId}
            freshId={freshId}
            onFreshEnd={() => setFreshId(null)}
            openModal={openModal}
            onTour={() => setTourRun((run) => run + 1)}
            openTask={openTask}
            toggleTask={toggleTask}
          />
        )}
      </section>

      {/* Presence owns the mount lifetime, so `selectedTaskId` is the only
          panel state: mount = open, unmount = slide back out. The panel keeps
          its own width and slides on `--open` (see tasks.css), so its text
          never rewraps while it moves. */}
      <AnimatePresence>
        {selectedTask && (
          <motion.div
            key="work-panel"
            initial="closed"
            animate="open"
            exit="closed"
            variants={taskPanelVariants}
            transition={reduced ? noMotion : snap(DUR.panel)}
            className="work-panel"
          >
            <TaskDetailDrawer
              task={selectedTask}
              currentUser={session.status === "authed" ? session.user : null}
              projects={projects}
              kpis={containerKpis}
              onAgentChange={(detail) =>
                setTasks((rows) =>
                  rows.map((row) =>
                    row.id === selectedTask.id
                      ? {
                          ...row,
                          agent_ready: detail.ready,
                          agent_sync_paused: detail.paused,
                          revision: detail.revision,
                        }
                      : row
                  )
                )
              }
              onClose={closeDrawer}
              onUpdate={(patch) => updateTaskField(selectedTask.id, patch)}
              onSetKpis={(bindings) => setTaskKpis(selectedTask.id, bindings)}
              onToggleFlag={() => toggleFlag(selectedTask)}
              onRetryGitHub={() => retryGitHubIssue(selectedTask)}
              onDelete={() => removeTask(selectedTask.id)}
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Presence owns the mount, which is what `if (!open) return null` used
          to do from inside. One gate, not two, so the modal can animate out. */}
      <AnimatePresence>
        {modalOpen && (
          <NewTaskModal
            workspaceName={selected?.name ?? ""}
            title={newTitle}
            setTitle={setNewTitle}
            description={newDescription}
            setDescription={setNewDescription}
            priority={newPriority}
            setPriority={setNewPriority}
            status={newStatus}
            setStatus={setNewStatus}
            size={newSize}
            setSize={setNewSize}
            startDate={newStartDate}
            setStartDate={setNewStartDate}
            ownDueDate={ownDueDate}
            followSize={followSize}
            dueDate={newDueDate}
            setDueDate={setNewDueDate}
            projects={projects}
            kpis={containerKpis.filter((k) => k.owner_id === currentUserId)}
            projectId={newProjectId}
            setProjectId={setNewProjectId}
            kpiBindings={newKpis}
            setKpiBindings={setNewKpis}
            assigneeId={newAssigneeId}
            setAssigneeId={setNewAssigneeId}
            currentUserId={currentUserId}
            subtasks={newSubtasks}
            setSubtasks={setNewSubtasks}
            files={newFiles}
            setFiles={setNewFiles}
            githubRepositories={githubRepositories}
            publishToGitHub={publishToGitHub}
            setPublishToGitHub={setPublishToGitHub}
            githubRepositoryId={githubRepositoryId}
            setGitHubRepositoryId={setGitHubRepositoryId}
            creating={creating}
            onSubmit={createTaskFromModal}
            onClose={resetAndCloseModal}
            onKeyDown={onModalKey}
          />
        )}
      </AnimatePresence>

      {/* PRD-13: the walkthrough, started from the empty board. Mounted here
          rather than in AppShell so it can wait on this page's own
          `boardReady` and read its state (the form being open, a task
          existing, a panel open) instead of lifting any of it. */}
      <TourOverlay
        key={tourRun}
        started={tourRun > 0}
        boardReady={boardReady}
        progress={tourProgress}
      />
    </div>
  );
}
