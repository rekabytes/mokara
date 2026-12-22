"use client";

import { useState } from "react";
import { Bars, Status } from "@/components/site/SiteBoard";

const PICKS = [
  {
    title: "Break it down",
    text: "Turn a bigger task into smaller steps, and see how far along it is.",
  },
  { title: "Talk it through", text: "Comments and replies sit under the task they’re about." },
  { title: "Bring it together", text: "Files, priority and due date, all in reach." },
];

/** Each point lights the matching part of the example task. */
export function HomeTask() {
  const [active, setActive] = useState(0);
  const part = (index: number) => `site-part${index === active ? " site-on" : ""}`;

  return (
    <div className="site-task-in">
      <div className="site-drawer">
        <h3>Audit design tokens across surfaces</h3>
        <p className="site-d">
          Walk every screen, list hardcoded colors and radii, map each to the token it should read.
        </p>
        <div className="site-chips">
          <span>
            <Status value="going" />
            In progress
          </span>
          <span>
            <Bars priority="high" />
            High
          </span>
          <span>Due Sep 6</span>
        </div>
        <div className={part(0)}>
          <h4>
            Steps<span>1 of 3</span>
          </h4>
          <ul className="site-steps">
            <li className="site-x">
              <Status value="done" />
              List hardcoded colors
            </li>
            <li>
              <Status value="todo" />
              Check spacing and radii
            </li>
            <li>
              <Status value="todo" />
              Map each value to a token
            </li>
          </ul>
        </div>
        <div className={part(1)}>
          <h4>
            Comments<span>2</span>
          </h4>
          <div className="site-msg">
            <span className="site-av">J</span>
            <div>
              <b>Jonas Weber</b>
              <small>9h ago</small>
              <br />
              Colors are consistent. Spacing still has hard-coded values in the drawer.
            </div>
          </div>
          <div className="site-msg">
            <span className="site-av">M</span>
            <div>
              <b>Mira Tan</b>
              <small>8h ago</small>
              <br />
              Good catch. Let’s fix the drawer first.
            </div>
          </div>
        </div>
        <div className={part(2)}>
          <h4>
            Files<span>1</span>
          </h4>
          <div className="site-file">
            <i>PDF</i>
            <div>
              token-inventory.pdf<small>Added by Jonas</small>
            </div>
          </div>
        </div>
      </div>
      <ul className="site-picks">
        {PICKS.map((pick, index) => (
          <li key={pick.title}>
            <button type="button" aria-pressed={index === active} onClick={() => setActive(index)}>
              <strong>{pick.title}</strong>
              <span>
                <i>{pick.text}</i>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
