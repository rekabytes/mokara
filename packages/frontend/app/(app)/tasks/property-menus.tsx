"use client";

import { PRIORITY_LABELS, TASK_STATUS_LABELS } from "@mokara/shared/options";
import { MenuAction, MenuItem, PropertyMenu, type PropertyLook } from "@/components/PropertyMenu";
import { Avatar } from "@/components/Avatar";
import { LineIcon } from "@/components/LineIcon";
import { PriorityBars } from "@/components/PriorityBars";
import { SizeBadge } from "@/components/SizeBadge";
import { StatusMark } from "@/components/StatusMark";
import { PRIORITY_IDS, STATUS_IDS } from "./board-model";
import { ProjectDot, SectionLabel } from "./chrome";
import type {
  BindingDraft,
  Kpi,
  Project,
  TaskPriority,
  TaskStatus,
  TeamMember,
  UserRef,
} from "@/lib/api";
import { cn } from "@/lib/cn";
import { SIZES, sizeOf } from "@mokara/shared/task-sizes";
// The task's property menus. The new-task form and the task panel both use
// them, with a different `look`, so the two can never offer different choices.
//
// They are presentational: every list arrives as a prop. The member list comes
// from `containerMembersAtom` in ./board-model, which the page-level fetch
// writes once and the form and the panel each read.
//
// Owner rule (2026-09-05): KPI binding is personal. `KpiMenu` only offers the
// signed-in user's own KPIs; a teammate's binding is shown but cannot be
// changed from here (the server preserves it).

export function StatusMenu({
  look,
  value,
  onChange,
}: {
  look: PropertyLook;
  value: TaskStatus;
  onChange: (status: TaskStatus) => void;
}) {
  return (
    <PropertyMenu
      look={look}
      label="Status"
      value={
        <>
          <StatusMark status={value} />
          <span>{TASK_STATUS_LABELS[value]}</span>
        </>
      }
    >
      {STATUS_IDS.map((status) => (
        <MenuItem
          key={status}
          selected={status === value}
          icon={<StatusMark status={status} />}
          onClick={() => onChange(status)}
        >
          {TASK_STATUS_LABELS[status]}
        </MenuItem>
      ))}
    </PropertyMenu>
  );
}

export function PriorityMenu({
  look,
  value,
  onChange,
}: {
  look: PropertyLook;
  value: TaskPriority;
  onChange: (priority: TaskPriority) => void;
}) {
  return (
    <PropertyMenu
      look={look}
      label="Priority"
      size="narrow"
      value={
        <>
          <PriorityBars priority={value} />
          <span>{PRIORITY_LABELS[value]}</span>
        </>
      }
    >
      {PRIORITY_IDS.map((priority) => (
        <MenuItem
          key={priority}
          selected={priority === value}
          icon={<PriorityBars priority={priority} />}
          onClick={() => onChange(priority)}
        >
          {PRIORITY_LABELS[priority]}
        </MenuItem>
      ))}
    </PropertyMenu>
  );
}

export function SizeMenu({
  look,
  value,
  onChange,
}: {
  look: PropertyLook;
  value: number | null;
  onChange: (size: number | null) => void;
}) {
  const current = sizeOf(value);
  return (
    <PropertyMenu
      look={look}
      label="Size"
      empty={!current}
      value={
        current ? (
          <>
            <SizeBadge size={current.size} />
            <span>{current.label}</span>
          </>
        ) : (
          <>
            <span className="size-badge" aria-hidden="true" />
            <span>No size</span>
          </>
        )
      }
    >
      {SIZES.map(({ size, label }) => (
        <MenuItem
          key={size}
          selected={size === value}
          icon={<SizeBadge size={size} />}
          onClick={() => onChange(size)}
        >
          {label}
        </MenuItem>
      ))}
      {current && (
        <>
          <hr />
          <MenuAction onClick={() => onChange(null)}>Remove size</MenuAction>
        </>
      )}
    </PropertyMenu>
  );
}

export function ProjectMenu({
  look,
  projects,
  value,
  onChange,
}: {
  look: PropertyLook;
  projects: Project[];
  value: string | null;
  onChange: (id: string | null) => void;
}) {
  const current = projects.find((p) => p.id === value);
  // Archived projects are picked nowhere; they're managed on the Team page.
  const live = projects.filter((p) => !p.archived);
  const team = live.filter((p) => p.scope === "team");
  const personal = live.filter((p) => p.scope === "personal");
  const item = (p: Project) => (
    <MenuItem
      key={p.id}
      selected={p.id === value}
      icon={<ProjectDot color={p.color} />}
      note={p.scope === "personal" ? (p.owner_username ?? undefined) : undefined}
      onClick={() => onChange(p.id)}
    >
      {p.name}
    </MenuItem>
  );
  return (
    <PropertyMenu
      look={look}
      label="Project"
      empty={!current}
      value={
        current ? (
          <>
            <ProjectDot color={current.color} />
            <span>{current.name}</span>
          </>
        ) : (
          <>
            <LineIcon name="folder" />
            <span>{look === "chip" ? "Project" : "No project"}</span>
          </>
        )
      }
    >
      <MenuItem
        selected={!value}
        icon={<span className="project-dot is-empty" />}
        onClick={() => onChange(null)}
      >
        No project
      </MenuItem>
      {live.length > 0 && <hr />}
      {team.length > 0 && personal.length > 0 && <SectionLabel>Team</SectionLabel>}
      {team.map(item)}
      {team.length > 0 && personal.length > 0 && <SectionLabel>Personal</SectionLabel>}
      {personal.map(item)}
      {live.length === 0 && <p className="prop-note">Create projects on the Team page.</p>}
    </PropertyMenu>
  );
}

// PRD-10: any member of the workspace, clearable to Unassigned.
export function AssigneeMenu({
  look,
  members,
  value,
  currentUserId,
  onChange,
}: {
  look: PropertyLook;
  members: TeamMember[];
  value: UserRef | null;
  currentUserId: string | null;
  onChange: (assigneeId: string | null) => void;
}) {
  const name = value ? value.display_name || value.username : null;
  return (
    <PropertyMenu
      look={look}
      label="Assignee"
      empty={!value}
      value={
        value && name ? (
          <>
            <Avatar name={name} />
            <span>{name}</span>
          </>
        ) : (
          <>
            <LineIcon name="person" />
            <span>{look === "chip" ? "Assignee" : "Unassigned"}</span>
          </>
        )
      }
    >
      <MenuItem
        selected={!value}
        icon={
          <span className="app-avatar is-empty">
            <LineIcon name="person" size={14} />
          </span>
        }
        onClick={() => onChange(null)}
      >
        Unassigned
      </MenuItem>
      <hr />
      {members.map((m) => (
        <MenuItem
          key={m.user_id}
          selected={m.user_id === value?.id}
          icon={<Avatar name={m.display_name || m.username} />}
          note={m.user_id === currentUserId ? "You" : m.role === "owner" ? "Owner" : undefined}
          onClick={() => onChange(m.user_id)}
        >
          {m.display_name || m.username}
        </MenuItem>
      ))}
    </PropertyMenu>
  );
}

export function KpiMenu({
  look,
  kpis,
  value,
  others = [],
  onChange,
}: {
  look: PropertyLook;
  /** The signed-in user's own KPIs. */
  kpis: Kpi[];
  value: BindingDraft[];
  /** Bindings teammates made, read-only here. */
  others?: { kpi_id: string; name: string; weight: number }[];
  onChange: (next: BindingDraft[]) => void;
}) {
  const own = value.map((b) => ({
    ...b,
    name: kpis.find((k) => k.id === b.kpi_id)?.name ?? "KPI",
  }));
  const shown = [...own, ...others];
  const sum = (list: { weight: number }[]) => list.reduce((total, b) => total + b.weight, 0);
  const total = sum(value);
  return (
    <PropertyMenu
      look={look}
      label="KPIs"
      kind="form"
      size="wide"
      empty={shown.length === 0}
      value={
        <>
          <LineIcon name="target" />
          {shown.length === 0 ? (
            <span>{look === "chip" ? "KPIs" : "None"}</span>
          ) : shown.length === 1 ? (
            <>
              <span>{shown[0].name}</span> {shown[0].weight}%
            </>
          ) : (
            <span>
              {shown.length} KPIs, {sum(shown)}%
            </span>
          )}
        </>
      }
    >
      <p className="prop-note">
        {kpis.length > 0
          ? "Choose what this task counts toward."
          : "You have no KPIs here yet. Create one in Analytics, under KPIs."}
      </p>
      {kpis.map((k) => {
        const binding = value.find((b) => b.kpi_id === k.id);
        return (
          <div key={k.id} className="kpi-line">
            <button
              type="button"
              role="checkbox"
              aria-checked={binding !== undefined}
              onClick={() =>
                onChange(
                  binding
                    ? value.filter((b) => b.kpi_id !== k.id)
                    : [...value, { kpi_id: k.id, weight: 25 }]
                )
              }
            >
              <span className="check-box">
                <LineIcon name="tick" size={11} weight={3.6} />
              </span>
              <span className="prop-name">{k.name}</span>
            </button>
            {binding && (
              <label>
                <input
                  key={binding.weight}
                  type="number"
                  min={1}
                  max={100}
                  defaultValue={binding.weight}
                  onBlur={(e) => {
                    const weight = Math.min(100, Math.max(1, Math.round(+e.target.value) || 1));
                    e.target.value = String(weight);
                    if (weight === binding.weight) return;
                    onChange(value.map((b) => (b.kpi_id === k.id ? { ...b, weight } : b)));
                  }}
                  aria-label={`Weight for ${k.name}`}
                />
                %
              </label>
            )}
          </div>
        );
      })}
      {others.length > 0 && (
        <p className="prop-note">
          Set by teammates: {others.map((b) => `${b.name} ${b.weight}%`).join(", ")}
        </p>
      )}
      {value.length > 0 && (
        <p className={cn("prop-note is-total", total > 100 && "is-late")}>
          {total}% of 100%{total > 100 ? `, over by ${total - 100}%` : ""}
        </p>
      )}
    </PropertyMenu>
  );
}
