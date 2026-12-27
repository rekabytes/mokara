"use client";
import { count } from "@mokara/shared/format";
import { useState, type ReactNode } from "react";
import { Avatar } from "@/components/Avatar";
import { LineIcon } from "@/components/LineIcon";
import { ReadFailed } from "@/components/ReadFailed";
import type { KpiProgress } from "@/lib/api";
import { goalValue, type KpiGoal, type KpiGoalList } from "@/lib/kpi-goals";
import { kpiGroups, kpiToday, reached, timeLeft } from "./kpi-model";
import type { Read } from "./use-analytics";

export function KpiList({
  goals,
  taskKpis,
  openId,
  onOpen,
  onNew,
  onNewFromTasks,
}: {
  goals: Read<KpiGoalList>;
  taskKpis: Read<{ kpis: KpiProgress[] }>;
  openId?: string;
  onOpen: (id: string) => void;
  onNew: () => void;
  onNewFromTasks: () => void;
}) {
  const today = kpiToday();
  const groups = goals.data && kpiGroups(goals.data.goals, today);
  const rows = (list: KpiGoal[]) => (
    <ul className="kpi-rows">
      {list.map((goal) => (
        <GoalRow
          key={goal.id}
          goal={goal}
          today={today}
          open={goal.id === openId}
          onOpen={() => onOpen(goal.id)}
        />
      ))}
    </ul>
  );
  const linked = taskKpis.data?.kpis;
  return (
    <>
      <section className="kpi-group" aria-labelledby="kpi-results">
        <h2 id="kpi-results">
          Results you record
          {groups && groups.current.length > 0 && <span>{groups.current.length}</span>}
        </h2>
        <p>Sales, reply times and other numbers. Someone checks in with the latest one.</p>
        {!groups ? (
          goals.error ? (
            <ReadFailed message={goals.error.message} onRetry={goals.refresh} />
          ) : (
            <p className="work-wait" role="status">
              Loading KPIs…
            </p>
          )
        ) : (
          <>
            {goals.data?.goals.length === 0 ? (
              <div className="work-none kpi-none">
                <h2>No results tracked yet</h2>
                <p>Pick one number that matters this month, such as sales, and set a target.</p>
                <button type="button" className="app-button" onClick={onNew}>
                  <LineIcon name="plus" weight={2.4} />
                  New KPI
                </button>
              </div>
            ) : groups.current.length > 0 ? (
              rows(groups.current)
            ) : (
              <p className="analytics-quiet">Nothing is running right now.</p>
            )}
            {groups.earlier.length > 0 && (
              <Folded label="Earlier periods" count={groups.earlier.length}>
                {rows(groups.earlier)}
              </Folded>
            )}
            {groups.archived.length > 0 && (
              <Folded label="Archived" count={groups.archived.length}>
                {rows(groups.archived)}
              </Folded>
            )}
          </>
        )}
      </section>
      <section className="kpi-group" aria-labelledby="kpi-tasks">
        <h2 id="kpi-tasks">
          Progress from tasks
          {linked && linked.length > 0 && <span>{linked.length}</span>}
        </h2>
        <p>These move on their own as linked tasks get done.</p>
        {linked && linked.length > 0 && (
          <button type="button" className="kpi-add" onClick={onNewFromTasks}>
            <LineIcon name="plus" weight={2.4} />
            Add
          </button>
        )}
        {!linked ? (
          taskKpis.error && (
            <ReadFailed message={taskKpis.error.message} onRetry={taskKpis.refresh} />
          )
        ) : linked.length === 0 ? (
          <div className="work-none kpi-none">
            <h2>No KPIs from tasks yet</h2>
            <p>Name one, then choose it on the tasks that count toward it.</p>
            <button type="button" className="app-button is-quiet" onClick={onNewFromTasks}>
              <LineIcon name="plus" weight={2.4} />
              New KPI from tasks
            </button>
          </div>
        ) : (
          <ul className="kpi-rows">
            {linked.map((kpi) => (
              <Row
                key={kpi.id}
                name={kpi.name}
                note={kpi.task_count ? count(kpi.task_count, "task") : "No tasks linked"}
                owner={kpi.owner_name}
                progress={kpi.progress}
                value={`${kpi.progress}%`}
                open={kpi.id === openId}
                onOpen={() => onOpen(kpi.id)}
              />
            ))}
          </ul>
        )}
      </section>
    </>
  );
}

function Folded({ label, count, children }: { label: string; count: number; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        className="work-group"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        <LineIcon name="chevron" size={14} weight={2.2} />
        {label}
        <span>{count}</span>
      </button>
      {open && children}
    </>
  );
}

export function GoalRow({
  goal,
  today,
  open,
  onOpen,
}: {
  goal: KpiGoal;
  today: string;
  open: boolean;
  onOpen: () => void;
}) {
  const done = reached(goal);
  const when = goal.archived ? "Archived" : timeLeft(goal, today);
  return (
    <Row
      name={goal.name}
      note={
        goal.scope === "personal"
          ? `Only you, ${when.charAt(0).toLowerCase()}${when.slice(1)}`
          : when
      }
      owner={goal.owner_id ? goal.owner_name : null}
      progress={goal.progress}
      value={goal.current_value === null ? "No result yet" : goalValue(goal, goal.current_value)}
      target={done ? "Target reached" : `Target ${goalValue(goal, goal.target)}`}
      done={done}
      open={open}
      onOpen={onOpen}
    />
  );
}

function Row({
  name,
  note,
  owner,
  progress,
  value,
  target,
  done = false,
  open,
  onOpen,
}: {
  name: string;
  note: string;
  owner: string | null;
  progress: number | null;
  value: string;
  target?: string;
  done?: boolean;
  open: boolean;
  onOpen: () => void;
}) {
  return (
    <li>
      <button type="button" className="kpi-row" data-open={open || undefined} onClick={onOpen}>
        <span className="kpi-name">
          <b>{name}</b>
          <small>{note}</small>
        </span>
        {owner ? (
          <span title={owner}>
            <Avatar name={owner} />
          </span>
        ) : (
          <span className="app-avatar is-empty" title="No owner" />
        )}
        <span className="app-meter" aria-hidden="true">
          <i style={{ width: `${progress ?? 0}%` }} />
        </span>
        <span className="kpi-value">
          <b>{value}</b>
          {target && <small data-done={done || undefined}>{target}</small>}
        </span>
      </button>
    </li>
  );
}
