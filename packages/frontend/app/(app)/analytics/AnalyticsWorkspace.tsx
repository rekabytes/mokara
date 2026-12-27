"use client";
import { count } from "@mokara/shared/format";
import { useCallback, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { LineIcon } from "@/components/LineIcon";
import { PageHeader } from "@/components/PageHeader";
import { MenuItem, PropertyMenu } from "@/components/PropertyMenu";
import { ReadFailed } from "@/components/ReadFailed";
import { SidePanel } from "@/components/SidePanel";
import { api, type KpiProgress } from "@/lib/api";
import { useContainers } from "@/lib/containers";
import type { KpiGoal } from "@/lib/kpi-goals";
import { refreshContainerMeta } from "@/lib/meta";
import { DUR, snap } from "@/lib/motion";
import { useSession } from "@/lib/session";
import { CheckInDialog } from "./CheckInDialog";
import { KpiDialog } from "./KpiDialog";
import { KpiList } from "./KpiList";
import { KpiPanel } from "./KpiPanel";
import { Overview } from "./Overview";
import { TaskKpiDialog } from "./TaskKpiDialog";
import { TaskKpiPanel } from "./TaskKpiPanel";
import { TaskPanel } from "./TaskPanel";
import { Timeline, TimelineKey, type TimelineHandle } from "./Timeline";
import { localDay } from "./days";
import { kpiToday } from "./kpi-model";
import { isEmpty, PERIODS, type Period } from "./overview-model";
import { useAnalytics } from "./use-analytics";

const TABS = [
  { id: "overview", label: "Overview" },
  { id: "timeline", label: "Timeline" },
  { id: "kpis", label: "KPIs" },
] as const;
type Tab = (typeof TABS)[number]["id"];
type Dialog =
  | { kind: "new" | "new_task_kpi" }
  | { kind: "check_in" | "edit" | "next"; goal: KpiGoal }
  | { kind: "rename_task_kpi" | "delete_task_kpi"; kpi: KpiProgress };

export function AnalyticsWorkspace({ teamId }: { teamId: string }) {
  const { activity, progress, taskKpis, goals } = useAnalytics(teamId);
  const session = useSession();
  const user = session.status === "authed" ? session.user : null;
  const userId = user?.id ?? null;
  const { containers } = useContainers();
  const leads = containers.find((row) => row.id === teamId)?.role === "owner";
  const [tab, setTab] = useState<Tab>("overview");
  const [period, setPeriod] = useState<Period>(30);
  const [taskId, setTaskId] = useState<string | null>(null);
  const [kpiId, setKpiId] = useState<string | null>(null);
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const timeline = useRef<TimelineHandle>(null);
  const [today] = useState(() => localDay(Date.now()));

  const tasks = progress.data?.tasks;
  const task = tab === "kpis" ? undefined : tasks?.find((row) => row.id === taskId);
  const goal = tab === "kpis" ? goals.data?.goals.find((row) => row.id === kpiId) : undefined;
  const taskKpi = tab === "kpis" ? taskKpis.data?.kpis.find((row) => row.id === kpiId) : undefined;

  const close = useCallback(() => {
    setTaskId(null);
    setKpiId(null);
  }, []);
  const show = (next: Tab) => {
    close();
    setTab(next);
  };
  const closeDialog = () => setDialog(null);
  const saved = (id: string) => {
    setDialog(null);
    setKpiId(id);
    goals.refresh();
  };

  /** Tasks reads its KPI menu from the shared list, so that one reads again too. */
  const taskKpisChanged = (id: string | null) => {
    setDialog(null);
    setKpiId(id);
    taskKpis.refresh();
    void refreshContainerMeta(teamId);
  };

  const waiting = (what: string) => (
    <p className="work-none work-wait" role="status">
      Loading {what}…
    </p>
  );
  function content() {
    if (tab === "overview") {
      const failed = activity.data ? null : activity.error;
      if (failed) return <ReadFailed message={failed.message} onRetry={activity.refresh} />;
      if (!activity.data) return waiting("analytics");
      return (
        <Overview
          data={activity.data}
          progress={progress}
          period={period}
          today={today}
          openId={task?.id}
          onOpen={setTaskId}
          onTimeline={() => show("timeline")}
        />
      );
    }
    if (tab === "timeline") {
      if (!tasks)
        return progress.error ? (
          <div className="analytics-inset">
            <ReadFailed message={progress.error.message} onRetry={progress.refresh} />
          </div>
        ) : (
          <div className="analytics-inset">{waiting("the timeline")}</div>
        );
      return (
        <Timeline ref={timeline} tasks={tasks} today={today} openId={task?.id} onOpen={setTaskId} />
      );
    }
    return (
      <KpiList
        goals={goals}
        taskKpis={taskKpis}
        openId={goal?.id ?? taskKpi?.id}
        onOpen={setKpiId}
        onNew={() => setDialog({ kind: "new" })}
        onNewFromTasks={() => setDialog({ kind: "new_task_kpi" })}
      />
    );
  }

  return (
    <div className="work-page">
      <section className="work-list" aria-label="Analytics">
        <div className="work-head">
          <PageHeader
            actions={
              tab === "kpis" &&
              goals.data &&
              goals.data.goals.length > 0 && (
                <button
                  type="button"
                  className="app-button"
                  aria-label="New KPI"
                  onClick={() => setDialog({ kind: "new" })}
                >
                  <LineIcon name="plus" weight={2.4} />
                  <span>New KPI</span>
                </button>
              )
            }
          >
            Analytics
          </PageHeader>
          <div className="work-tools">
            <div className="work-tabs" role="group" aria-label="Show">
              {TABS.map(({ id, label }) => (
                <button key={id} type="button" aria-pressed={tab === id} onClick={() => show(id)}>
                  {label}
                  {tab === id && (
                    <motion.span
                      layoutId="analytics-tab-line"
                      className="work-tab-line"
                      transition={snap(DUR.base)}
                    />
                  )}
                </button>
              ))}
            </div>
            {tab === "overview" && activity.data && !isEmpty(activity.data) && (
              <PropertyMenu
                look="sort"
                size="narrow"
                label="Period"
                value={
                  <>
                    <b>Last {period} days</b>
                    <LineIcon name="chevron" size={14} weight={2.2} />
                  </>
                }
              >
                {PERIODS.map((days) => (
                  <MenuItem key={days} selected={days === period} onClick={() => setPeriod(days)}>
                    Last {days} days
                  </MenuItem>
                ))}
              </PropertyMenu>
            )}
            {tab === "timeline" && tasks && tasks.length > 0 && (
              <div className="timeline-move">
                <button
                  type="button"
                  aria-label="Two weeks earlier"
                  onClick={() => timeline.current?.move(-14)}
                >
                  <LineIcon name="back" weight={2.2} />
                </button>
                <button type="button" onClick={() => timeline.current?.today()}>
                  Today
                </button>
                <button
                  type="button"
                  aria-label="Two weeks later"
                  onClick={() => timeline.current?.move(14)}
                >
                  <LineIcon name="forward" weight={2.2} />
                </button>
              </div>
            )}
          </div>
        </div>
        {tab === "timeline" ? (
          <>
            {content()}
            {tasks && tasks.length > 0 && <TimelineKey />}
          </>
        ) : (
          // Its own scroll position per tab.
          <div key={tab} className="work-scroll">
            {content()}
          </div>
        )}
      </section>

      <SidePanel>
        {task ? (
          <TaskPanel key={task.id} task={task} today={today} onClose={close} />
        ) : goal ? (
          <KpiPanel
            key={goal.id}
            teamId={teamId}
            goal={goal}
            userId={userId}
            onDialog={(kind) => setDialog({ kind, goal })}
            onOpen={setKpiId}
            onChanged={goals.refresh}
            onClose={close}
          />
        ) : taskKpi ? (
          <TaskKpiPanel
            key={taskKpi.id}
            kpi={taskKpi}
            canManage={leads || taskKpi.owner_username === user?.username}
            onRename={() => setDialog({ kind: "rename_task_kpi", kpi: taskKpi })}
            onDelete={() => setDialog({ kind: "delete_task_kpi", kpi: taskKpi })}
            onClose={close}
          />
        ) : null}
      </SidePanel>

      <AnimatePresence>
        {dialog?.kind === "check_in" && (
          <CheckInDialog
            key="check-in"
            teamId={teamId}
            goal={dialog.goal}
            today={kpiToday()}
            onSaved={saved}
            onClose={closeDialog}
          />
        )}
        {(dialog?.kind === "new_task_kpi" || dialog?.kind === "rename_task_kpi") && (
          <TaskKpiDialog
            key="task-kpi"
            teamId={teamId}
            kpi={dialog.kind === "rename_task_kpi" ? dialog.kpi : null}
            onSaved={taskKpisChanged}
            onClose={closeDialog}
          />
        )}
        {dialog?.kind === "delete_task_kpi" && (
          <ConfirmDialog
            key="delete-task-kpi"
            title={`Delete ${dialog.kpi.name}?`}
            help={
              dialog.kpi.task_count
                ? `${count(dialog.kpi.task_count, "task")} still ${dialog.kpi.task_count === 1 ? "counts" : "count"} toward it. Take it off ${dialog.kpi.task_count === 1 ? "that task" : "those tasks"} first, then delete it here.`
                : "No tasks count toward it. This can’t be undone."
            }
            action="Delete KPI"
            danger
            failed="Couldn’t delete the KPI. Try again."
            onConfirm={() => api.deleteKpi(dialog.kpi.id)}
            onDone={() => taskKpisChanged(null)}
            onClose={closeDialog}
          />
        )}
        {(dialog?.kind === "new" || dialog?.kind === "edit" || dialog?.kind === "next") &&
          goals.data &&
          userId && (
            <KpiDialog
              key="kpi"
              teamId={teamId}
              userId={userId}
              list={goals.data}
              goal={dialog.kind === "edit" ? dialog.goal : null}
              previous={dialog.kind === "next" ? dialog.goal : null}
              today={kpiToday()}
              onSaved={saved}
              onClose={closeDialog}
            />
          )}
      </AnimatePresence>
    </div>
  );
}
