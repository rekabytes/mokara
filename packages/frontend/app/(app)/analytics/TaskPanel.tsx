"use client";
import Link from "next/link";
import { useSetAtom } from "jotai";
import { LineIcon } from "@/components/LineIcon";
import { PanelContent } from "@/components/SidePanel";
import { SizeBadge } from "@/components/SizeBadge";
import { StatusMark } from "@/components/StatusMark";
import type { ProgressTask } from "@/lib/api";
import { openTaskAtom } from "@/lib/open-task";
import { sizeOf } from "@mokara/shared/task-sizes";
import { dayName } from "./days";
import { lane, story, verdict } from "./timeline-model";

const STATUS = { todo: "To do", in_progress: "In progress", done: "Done", canceled: "Canceled" };

/** How one task went against its deadline. Editing stays in Tasks. */
export function TaskPanel({
  task,
  today,
  onClose,
}: {
  task: ProgressTask;
  today: number;
  onClose: () => void;
}) {
  const openTask = useSetAtom(openTaskAtom);
  const item = lane(task, today);
  const { text, bad } = verdict(item, today);
  return (
    <PanelContent
      label="Task"
      onClose={onClose}
      top={
        <div className="work-detail-top">
          <span className="work-detail-id">
            {task.id.replaceAll("-", "").slice(0, 6).toUpperCase()}
          </span>
          <button type="button" className="app-icon-button" aria-label="Close" onClick={onClose}>
            <LineIcon name="close" size={18} weight={2} />
          </button>
        </div>
      }
    >
      <h2>{task.title}</h2>
      <p className="task-verdict" data-bad={bad || undefined}>
        {text}
      </p>
      <dl className="app-props">
        <dt>Status</dt>
        <dd className="app-prop-text analytics-with-mark">
          <StatusMark status={task.status} />
          {STATUS[task.status]}
        </dd>
        <dt>Size</dt>
        <dd className="app-prop-text analytics-with-mark">
          <SizeBadge size={task.size} />
          {sizeOf(task.size)?.label ?? "No size"}
        </dd>
        <dt>Start</dt>
        <dd className="app-prop-text">{dayName(item.planned, today)}</dd>
        <dt>Due</dt>
        <dd className="app-prop-text">{dayName(item.due, today)}</dd>
      </dl>
      <section>
        <h3>What happened</h3>
        <ol className="task-story">
          {story(task, item).map((event, index) => (
            <li key={index} data-mark={event.mark}>
              <i />
              <span>
                <b>{event.title}</b>
                {event.note && <small>{event.note}</small>}
              </span>
              <time>{dayName(event.day, today)}</time>
            </li>
          ))}
        </ol>
      </section>
      <div className="work-buttons">
        <Link className="app-button" href="/tasks" onClick={() => openTask(task.id)}>
          Open in Tasks
        </Link>
      </div>
    </PanelContent>
  );
}
