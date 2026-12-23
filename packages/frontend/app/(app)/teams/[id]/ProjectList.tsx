"use client";
import { useState } from "react";
import { LineIcon } from "@/components/LineIcon";
import type { Project } from "@/lib/api";
import { percentDone, projectGroups, type Member } from "./team-model";

export function ProjectList({
  projects,
  members,
  userId,
  solo,
  openId,
  onOpen,
  onNew,
}: {
  projects: Project[];
  members: Member[];
  userId: string;
  solo: boolean;
  openId?: string;
  onOpen: (id: string) => void;
  onNew: () => void;
}) {
  const [unfolded, setUnfolded] = useState(false);
  const groups = projectGroups(projects, { userId, solo, members });
  const archived = projects.filter((project) => project.archived);
  const rows = (list: Project[]) => (
    <ul className="work-rows team-projects">
      {list.map((project) => (
        <li key={project.id}>
          <button
            type="button"
            className="work-row"
            data-open={project.id === openId || undefined}
            data-quiet={project.archived || undefined}
            onClick={() => onOpen(project.id)}
          >
            <i className="project-dot" style={{ background: project.color ?? "#64748b" }} />
            <span className="work-row-name">
              <b>{project.name}</b>
            </span>
            <span className="app-meter" aria-hidden="true">
              <i style={{ width: `${percentDone(project)}%` }} />
            </span>
            <span className="work-row-note is-end">
              {project.task_count
                ? `${project.task_done_count} of ${project.task_count} done`
                : "No tasks yet"}
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
  return (
    <>
      {groups.length === 0 && (
        <div className="work-none">
          <h2>{archived.length ? "No active projects" : "No projects yet"}</h2>
          <p>A project groups tasks, so you can see how far a piece of work has come.</p>
          <button type="button" className="app-button" onClick={onNew}>
            <LineIcon name="plus" weight={2.4} />
            New project
          </button>
        </div>
      )}
      {groups.map((group) => (
        <section key={group.id}>
          <h2 className="team-group">
            {group.label} <span>{group.projects.length}</span>
          </h2>
          {rows(group.projects)}
        </section>
      ))}
      {archived.length > 0 && (
        <>
          <button
            type="button"
            className="work-group"
            aria-expanded={unfolded}
            onClick={() => setUnfolded(!unfolded)}
          >
            <LineIcon name="chevron" size={14} weight={2.2} />
            Archived
            <span>{archived.length}</span>
          </button>
          {unfolded && rows(archived)}
        </>
      )}
    </>
  );
}
