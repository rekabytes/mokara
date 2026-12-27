"use client";
import { fullDay } from "@mokara/shared/format";
import Link from "next/link";
import { Avatar } from "@/components/Avatar";
import { LineIcon } from "@/components/LineIcon";
import { PanelContent } from "@/components/SidePanel";
import type { Project, Task } from "@/lib/api";
import { TaskLines } from "./TaskLines";
import { personName, type Member } from "./team-model";

export function PersonPanel({
  teamId,
  person,
  userId,
  tasks,
  projects,
  onProject,
  onClose,
}: {
  teamId: string;
  person: Member;
  userId: string;
  tasks: Task[] | null;
  projects: Project[];
  onProject: (id: string) => void;
  onClose: () => void;
}) {
  const name = personName(person);
  const assigned = tasks?.filter((task) => task.assignee?.id === person.user_id);
  const made = projects.filter(
    (project) => project.owner_id === person.user_id && !project.archived
  );
  return (
    <PanelContent
      label={name}
      onClose={onClose}
      top={
        <div className="work-detail-top">
          <span className="team-kind">{person.role === "owner" ? "Owner" : "Member"}</span>
          <button type="button" className="app-icon-button" aria-label="Close" onClick={onClose}>
            <LineIcon name="close" size={18} weight={2} />
          </button>
        </div>
      }
    >
      <div className="team-who">
        <Avatar name={name} size="hero" />
        <div>
          <h2>{name}</h2>
          <p>@{person.username}</p>
        </div>
      </div>
      <dl className="app-props">
        <dt>Joined</dt>
        <dd className="app-prop-text">{fullDay(person.joined_at)}</dd>
      </dl>
      {person.user_id === userId && (
        <div className="work-buttons">
          <Link className="app-button is-quiet" href="/settings">
            Edit your profile
          </Link>
        </div>
      )}
      {assigned && (
        <section>
          <h3>
            Open tasks <span>{assigned.length}</span>
          </h3>
          {assigned.length ? (
            <TaskLines teamId={teamId} tasks={assigned} />
          ) : (
            <p className="team-quiet">Nothing assigned right now.</p>
          )}
        </section>
      )}
      {made.length > 0 && (
        <section>
          <h3>
            Projects <span>{made.length}</span>
          </h3>
          <ul className="team-lines">
            {made.map((project) => (
              <li key={project.id}>
                <button type="button" onClick={() => onProject(project.id)}>
                  <i className="project-dot" style={{ background: project.color ?? "#64748b" }} />
                  <b>{project.name}</b>
                  <em>
                    {project.task_count
                      ? `${project.task_done_count} of ${project.task_count} done`
                      : "No tasks yet"}
                  </em>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </PanelContent>
  );
}
