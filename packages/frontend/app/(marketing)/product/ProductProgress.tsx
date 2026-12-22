"use client";

import { useState } from "react";

const GOALS = ["Design consistency", "On-time delivery"];
/** Each task splits 100 points between the two goals, as task KPIs do in the app. */
const TASKS: { title: string; weights: [number, number] }[] = [
  { title: "Ship color tokens v2", weights: [70, 30] },
  { title: "Audit design tokens", weights: [60, 40] },
  { title: "Rebuild the pricing page", weights: [50, 50] },
  { title: "Check every page on a phone", weights: [20, 80] },
];

export function ProductProgress() {
  const [done, setDone] = useState([true, false, false, false]);
  const count = done.filter(Boolean).length;
  const percent = `${Math.round((100 * count) / TASKS.length)}%`;
  const goal = (index: number) => {
    const total = TASKS.reduce((sum, task) => sum + task.weights[index], 0);
    const earned = TASKS.reduce((sum, task, i) => sum + (done[i] ? task.weights[index] : 0), 0);
    return `${Math.round((100 * earned) / total)}%`;
  };

  return (
    <div className="site-prog">
      <div className="site-prog-l">
        <h3>Website Redesign</h3>
        <p>Tick a task to see what moves.</p>
        {TASKS.map((task, index) => (
          <label key={task.title}>
            <input
              type="checkbox"
              checked={done[index]}
              onChange={(event) => setDone(done.with(index, event.target.checked))}
            />
            <span>{task.title}</span>
          </label>
        ))}
      </div>
      <div className="site-prog-r">
        <div className="site-big">
          <output>{percent}</output>
          <span>
            {count} of {TASKS.length} tasks done
          </span>
        </div>
        <div className="site-bar">
          <i style={{ width: percent }} />
        </div>
        <h4>Goals these tasks count toward</h4>
        {GOALS.map((name, index) => (
          <div className="site-kpi" key={name}>
            <span>
              {name}
              <b>{goal(index)}</b>
            </span>
            <div className="site-bar">
              <i style={{ width: goal(index) }} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
