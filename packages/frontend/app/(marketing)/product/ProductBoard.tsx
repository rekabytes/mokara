"use client";

import { Fragment, useState } from "react";
import { Bars, SiteBoard, Status, swatch, type SiteStatus } from "@/components/site/SiteBoard";
import { EXAMPLE_TASKS } from "./product-data";

const FILTERS = [
  ["active", "Active"],
  ["today", "Today"],
  ["week", "This week"],
  ["done", "Done"],
] as const;
type Filter = (typeof FILTERS)[number][0];

const LABELS: Record<SiteStatus, string> = { todo: "Todo", going: "In progress", done: "Done" };
const ORDER: SiteStatus[] = ["todo", "going", "done"];

function visible(filter: Filter) {
  return EXAMPLE_TASKS.filter((task) => {
    if (filter === "done") return task.status === "done";
    if (task.status === "done") return false;
    if (filter === "today") return task.due === "Today";
    return filter === "active" || task.due !== "Next week";
  });
}

/** Working example: filters on the left, the open task on the right. */
export function ProductBoard() {
  const [filter, setFilter] = useState<Filter>("active");
  const [openId, setOpenId] = useState("BF851C");
  const tasks = visible(filter);
  const open = tasks.find((task) => task.id === openId) ?? tasks[0];

  return (
    <div className="site-stage">
      <SiteBoard
        className="site-desk"
        tabs={
          <div className="site-seg" role="group" aria-label="Filter tasks">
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
        aside={
          <div className="site-side" aria-live="polite">
            <h3>{open.title}</h3>
            <p className="site-d">{open.description}</p>
            <div className="site-chips">
              <span>
                <Status value={open.status} />
                {LABELS[open.status]}
              </span>
              <span>
                <i className="site-dot" style={swatch(open.color)} />
                {open.project}
              </span>
            </div>
            <dl>
              <div>
                <dt>Owner</dt>
                <dd>{open.owner}</dd>
              </div>
              <div>
                <dt>Due</dt>
                <dd>{open.due}</dd>
              </div>
            </dl>
            <h4>
              Steps
              <span>
                {open.steps.filter(([, done]) => done).length} of {open.steps.length}
              </span>
            </h4>
            <ul className="site-steps">
              {open.steps.map(([title, done]) => (
                <li key={title} className={done ? "site-x" : undefined}>
                  <Status value={done ? "done" : "todo"} />
                  {title}
                </li>
              ))}
            </ul>
            <h4>Comments</h4>
            <div className="site-msg">
              <span className="site-av">{open.comment[0][0]}</span>
              <div>
                <b>{open.comment[0]}</b>
                <br />
                {open.comment[1]}
              </div>
            </div>
          </div>
        }
      >
        {ORDER.map((status) => {
          const group = tasks.filter((task) => task.status === status);
          if (group.length === 0) return null;
          return (
            <Fragment key={status}>
              <div className="site-group">
                {LABELS[status]} <span>{group.length}</span>
              </div>
              {group.map((task) => (
                <button
                  key={task.id}
                  type="button"
                  className={`site-row${task === open ? " site-hit" : ""}${status === "done" ? " site-done" : ""}`}
                  aria-pressed={task === open}
                  onClick={() => setOpenId(task.id)}
                >
                  <Bars priority={task.priority} />
                  <span className="site-id">{task.id}</span>
                  <Status value={status} />
                  <span className="site-t">{task.title}</span>
                  <span className="site-p">{task.due}</span>
                </button>
              ))}
            </Fragment>
          );
        })}
      </SiteBoard>
      <p className="site-try">Try it. Pick a filter or open a task.</p>
    </div>
  );
}
