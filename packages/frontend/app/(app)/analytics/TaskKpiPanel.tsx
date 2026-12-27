"use client";
import { TASK_STATUS_LABELS } from "@mokara/shared/options";
import { count } from "@mokara/shared/format";
import Link from "next/link";
import { Avatar } from "@/components/Avatar";
import { LineIcon } from "@/components/LineIcon";
import { MenuAction, PropertyMenu } from "@/components/PropertyMenu";
import { PanelContent } from "@/components/SidePanel";
import { StatusMark } from "@/components/StatusMark";
import type { KpiProgress } from "@/lib/api";

const COUNTS = [
  { status: "done", worth: "Counts in full" },
  { status: "in_progress", worth: "Counts half" },
  { status: "todo", worth: "Doesn’t count yet" },
] as const;

export function TaskKpiPanel({
  kpi,
  canManage,
  onRename,
  onDelete,
  onClose,
}: {
  kpi: KpiProgress;
  canManage: boolean;
  onRename: () => void;
  onDelete: () => void;
  onClose: () => void;
}) {
  return (
    <PanelContent
      label="KPI"
      onClose={onClose}
      top={
        <div className="work-detail-top">
          <span className="kpi-kind">Moves with its tasks</span>
          {canManage && (
            <PropertyMenu
              look="icon"
              kind="form"
              label="KPI actions"
              value={<LineIcon name="dots" size={18} weight={2.6} />}
            >
              <MenuAction onClick={onRename}>
                <LineIcon name="pencil" />
                Rename
              </MenuAction>
              <hr />
              <MenuAction danger onClick={onDelete}>
                <LineIcon name="trash" />
                Delete
              </MenuAction>
            </PropertyMenu>
          )}
          <button type="button" className="app-icon-button" aria-label="Close" onClick={onClose}>
            <LineIcon name="close" size={18} weight={2} />
          </button>
        </div>
      }
    >
      <h2>{kpi.name}</h2>
      <p className="kpi-big">
        <b>{kpi.progress}%</b>
        <span>
          {kpi.task_count ? `from ${count(kpi.task_count, "task")}` : "no tasks linked yet"}
        </span>
      </p>
      <span
        className="app-meter kpi-meter"
        role="progressbar"
        aria-label={kpi.name}
        aria-valuenow={kpi.progress}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <i style={{ width: `${kpi.progress}%` }} />
      </span>
      <dl className="app-props">
        <dt>Owner</dt>
        <dd className="app-prop-text analytics-with-mark">
          <Avatar name={kpi.owner_name} />
          {kpi.owner_name}
        </dd>
      </dl>
      <section>
        <h3>How it’s counted</h3>
        <p className="analytics-note">
          Each linked task has a weight. A bigger weight moves the KPI more.
        </p>
        <ul className="kpi-weights">
          {COUNTS.map((row) => (
            <li key={row.status}>
              <StatusMark status={row.status} />
              {TASK_STATUS_LABELS[row.status]}
              <b>{row.worth}</b>
            </li>
          ))}
        </ul>
        <p className="analytics-note">Canceled tasks are left out.</p>
      </section>
      <div className="work-buttons">
        <Link className="app-button is-quiet" href="/tasks">
          {kpi.task_count ? "See tasks" : "Link a task"}
        </Link>
      </div>
    </PanelContent>
  );
}
