"use client";

import { PRIORITY_LABELS, TASK_STATUS_LABELS } from "@mokara/shared/options";
import { useState } from "react";
import {
  AppButton,
  Avatar,
  Checklist,
  Group,
  Message,
  Meter,
  Project,
  SiteAppList,
} from "@/components/site/SiteApp";
import { SiteIcon } from "@/components/site/SiteIcons";
import { Bars, Status } from "@/components/site/SiteMarks";
import { EXAMPLE_TASKS, type ExampleTask, type TaskFilter } from "./product-data";
import { columns } from "./columns";

const FILTERS: [TaskFilter, string][] = [
  ["active", "Active"],
  ["today", "Today"],
  ["week", "This week"],
  ["done", TASK_STATUS_LABELS.done],
];
const LABELS = {
  todo: TASK_STATUS_LABELS.todo,
  going: TASK_STATUS_LABELS.in_progress,
  done: TASK_STATUS_LABELS.done,
};
const ORDER = ["todo", "going", "done"] as const;

function visible(filter: TaskFilter) {
  return EXAMPLE_TASKS.filter((task) => {
    if (filter === "done") return task.status === "done";
    if (task.status === "done") return false;
    if (filter === "today") return /late|Today/.test(task.due);
    return filter === "active" || !/Dec 31|Jan/.test(task.due);
  });
}

/** Filters and the list on the left, the open task on the right. */
export function TourTasks() {
  const [filter, setFilter] = useState<TaskFilter>("active");
  const [openId, setOpenId] = useState("BF851C");
  const tasks = visible(filter);
  const open = tasks.find((task) => task.id === openId) ?? tasks[0];

  return (
    <>
      <SiteAppList
        title="Tasks"
        count="5 open"
        action={<AppButton>New task</AppButton>}
        tabs={
          <div className="demo-tabs" role="group" aria-label="Filter tasks">
            {FILTERS.map(([value, label]) => (
              <button
                key={value}
                type="button"
                aria-pressed={value === filter}
                onClick={() => setFilter(value)}
              >
                {label}
              </button>
            ))}
          </div>
        }
      >
        {ORDER.map((status) => {
          const group = tasks.filter((task) => task.status === status);
          if (group.length === 0) return null;
          return (
            <Group key={status} title={LABELS[status]} note={group.length}>
              {group.map((task) => (
                <button
                  key={task.id}
                  type="button"
                  className={`demo-row${task === open ? " is-hit" : ""}`}
                  style={columns("13px 76px")}
                  aria-pressed={task === open}
                  onClick={() => setOpenId(task.id)}
                >
                  <Status value={status} />
                  <b>{task.title}</b>
                  <span className="demo-wide">
                    <Bars priority={task.priority} />
                  </span>
                  <span className={`is-end${task.due.endsWith("late") ? " is-late" : ""}`}>
                    {task.due}
                  </span>
                </button>
              ))}
            </Group>
          );
        })}
      </SiteAppList>
      <TaskPanel task={open} />
    </>
  );
}

function TaskPanel({ task }: { task: ExampleTask }) {
  const done = task.checklist.filter(([, checked]) => checked).length;
  return (
    <div className="demo-panel" aria-live="polite">
      <span className="demo-id">{task.id}</span>
      <h3>{task.title}</h3>
      <p className="demo-desc">{task.description}</p>
      <dl className="demo-props">
        <dt>Status</dt>
        <dd>
          <Status value={task.status} />
          {LABELS[task.status]}
        </dd>
        <dt>Priority</dt>
        <dd>
          <Bars priority={task.priority} />
          {PRIORITY_LABELS[task.priority]}
        </dd>
        <dt>Due</dt>
        <dd>
          <SiteIcon name="calendar" size={16} />
          {task.dueLong}
        </dd>
        <dt>Assignee</dt>
        <dd>
          <Avatar name={task.assignee} />
          {task.assignee}
        </dd>
        <dt>Project</dt>
        <dd>
          <Project id={task.project} />
        </dd>
      </dl>
      <div className="demo-section">
        <h4>
          Checklist{" "}
          <span>
            {done} of {task.checklist.length}
          </span>
          <Meter percent={(100 * done) / task.checklist.length} />
        </h4>
        <Checklist items={task.checklist} />
      </div>
      <div className="demo-section">
        <h4>
          Comments <span>1</span>
        </h4>
        <Message name={task.comment[0]} time="2h ago">
          <p>{task.comment[1]}</p>
        </Message>
      </div>
    </div>
  );
}
