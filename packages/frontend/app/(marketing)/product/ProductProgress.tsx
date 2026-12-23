"use client";

import { useState } from "react";
import { Avatar, Meter } from "@/components/site/SiteApp";
import { Status } from "@/components/site/SiteMarks";

const KPIS = [
  { name: "Design consistency", owner: "Jonas Weber" },
  { name: "On-time delivery", owner: "Siti Rahman" },
];
/** Each task splits 100 points between the two KPIs, as tasks do in the app. */
const TASKS: { title: string; weights: [number, number] }[] = [
  { title: "Ship color tokens v2", weights: [70, 30] },
  { title: "Audit design tokens", weights: [60, 40] },
  { title: "Rebuild the pricing page", weights: [50, 50] },
  { title: "Check every page on a phone", weights: [20, 80] },
];

function Line({
  name,
  kind,
  owner,
  percent,
}: {
  name: string;
  kind: string;
  owner: string;
  percent: number;
}) {
  return (
    <div className="demo-kpi">
      <span>
        <b>{name}</b>
        <small>
          {kind}, {TASKS.length} tasks
        </small>
      </span>
      <Avatar name={owner} />
      <Meter percent={percent} />
      <output>{percent}%</output>
    </div>
  );
}

export function ProductProgress() {
  const [done, setDone] = useState([true, false, false, false]);
  const project = Math.round((100 * done.filter(Boolean).length) / TASKS.length);
  const kpi = (index: number) => {
    const total = TASKS.reduce((sum, task) => sum + task.weights[index], 0);
    const earned = TASKS.reduce((sum, task, i) => sum + (done[i] ? task.weights[index] : 0), 0);
    return Math.round((100 * earned) / total);
  };

  return (
    <div className="demo-card demo-flow">
      <div>
        <h3>Tasks</h3>
        <p>Tick one to see what moves.</p>
        {TASKS.map((task, index) => (
          <label key={task.title} className={done[index] ? "is-x" : undefined}>
            <input
              type="checkbox"
              checked={done[index]}
              onChange={(event) => setDone(done.with(index, event.target.checked))}
            />
            <Status value={done[index] ? "done" : "todo"} />
            <span>{task.title}</span>
            {done[index] && <small>Done</small>}
          </label>
        ))}
      </div>
      <div>
        <h3>Progress from tasks</h3>
        <p>These move on their own.</p>
        <Line name="Website Redesign" kind="Project" owner="Mira Tan" percent={project} />
        {KPIS.map((item, index) => (
          <Line
            key={item.name}
            name={item.name}
            kind="KPI"
            owner={item.owner}
            percent={kpi(index)}
          />
        ))}
      </div>
    </div>
  );
}
