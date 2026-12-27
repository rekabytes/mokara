"use client";
import { count } from "@mokara/shared/format";
import { Avatar } from "@/components/Avatar";
import { LineIcon } from "@/components/LineIcon";
import { MenuAction, PropertyMenu } from "@/components/PropertyMenu";
import { PanelContent } from "@/components/SidePanel";
import type { Project, Task } from "@/lib/api";
import { TaskLines } from "./TaskLines";
import { ownerName, percentDone, type Member } from "./team-model";

export function ProjectPanel({
  teamId,
  teamName,
  project,
  members,
  userId,
  solo,
  tasks,
  canManage,
  busy,
  onEdit,
  onArchive,
  onDelete,
  onClose,
}: {
  teamId: string;
  teamName: string;
  project: Project;
  members: Member[];
  userId: string;
  solo: boolean;
  tasks: Task[] | null;
  canManage: boolean;
  busy: boolean;
  onEdit: () => void;
  onArchive: () => void;
  onDelete: () => void;
  onClose: () => void;
}) {
  const mine = project.owner_id === userId;
  const maker = ownerName(project, members);
  const percent = percentDone(project);
  const open = tasks?.filter((task) => task.project_id === project.id);
  const kind = project.archived
    ? "Archived"
    : solo || (project.scope === "personal" && mine)
      ? "Your project"
      : project.scope === "team"
        ? "Team project"
        : `${maker}’s project`;
  return (
    <PanelContent
      label={project.name}
      onClose={onClose}
      top={
        <div className="work-detail-top">
          <span className="team-kind">{kind}</span>
          {canManage && (
            <PropertyMenu
              look="icon"
              kind="form"
              label="Project actions"
              value={<LineIcon name="dots" size={18} weight={2.6} />}
            >
              <MenuAction onClick={onEdit}>
                <LineIcon name="pencil" />
                Name and color
              </MenuAction>
              <MenuAction
                onClick={() => {
                  if (!busy) onArchive();
                }}
              >
                <LineIcon name={project.archived ? "restore" : "archive"} />
                {project.archived ? "Bring back" : "Archive"}
              </MenuAction>
              {!project.archived && (
                <>
                  <hr />
                  <MenuAction danger onClick={onDelete}>
                    <LineIcon name="trash" />
                    Delete
                  </MenuAction>
                </>
              )}
            </PropertyMenu>
          )}
          <button type="button" className="app-icon-button" aria-label="Close" onClick={onClose}>
            <LineIcon name="close" size={18} weight={2} />
          </button>
        </div>
      }
    >
      <h2 className="team-project-name">
        <i className="project-dot" style={{ background: project.color ?? "#64748b" }} />
        {project.name}
      </h2>
      <p className="team-big">
        <b>{percent}%</b>
        <span>
          {project.task_count
            ? `${project.task_done_count} of ${count(project.task_count, "task")} done`
            : "no tasks yet"}
        </span>
      </p>
      <span
        className="app-meter team-meter"
        role="progressbar"
        aria-label={project.name}
        aria-valuenow={percent}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <i style={{ width: `${percent}%` }} />
      </span>
      <dl className="app-props">
        <dt>Made by</dt>
        <dd className="app-prop-text team-maker">
          <Avatar name={maker} />
          {maker}
        </dd>
        <dt>Can use it</dt>
        <dd className="app-prop-text">
          {!solo && project.scope === "team"
            ? `Everyone in ${teamName}`
            : `Only ${mine ? "you" : maker}`}
        </dd>
      </dl>
      {open && (
        <section>
          <h3>
            Open tasks <span>{open.length}</span>
          </h3>
          {open.length ? (
            <TaskLines teamId={teamId} tasks={open} />
          ) : (
            <p className="team-quiet">
              {project.task_count
                ? "Nothing open."
                : "Choose this project on a task to add it here."}
            </p>
          )}
        </section>
      )}
    </PanelContent>
  );
}
