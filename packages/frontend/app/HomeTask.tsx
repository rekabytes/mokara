"use client";

import { useState } from "react";
import { Avatar, Checklist, Message, Meter, Project } from "@/components/site/SiteApp";
import { SiteIcon } from "@/components/site/SiteIcons";
import { Bars, Status } from "@/components/site/SiteMarks";

const PICKS = [
  {
    title: "Break it down",
    text: "Turn a bigger task into a checklist, and see how far along it is.",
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
      <div className="demo-panel">
        <span className="demo-id">BF851C</span>
        <h3>Audit design tokens</h3>
        <p className="demo-desc">
          Walk every screen and list the colors that don’t match the design system.
        </p>
        <dl className="demo-props">
          <dt>Status</dt>
          <dd>
            <Status value="going" />
            In progress
          </dd>
          <dt>Priority</dt>
          <dd>
            <Bars priority="high" />
            High
          </dd>
          <dt>Due</dt>
          <dd>
            <SiteIcon name="calendar" size={16} />
            Today, Dec 23
          </dd>
          <dt>Assignee</dt>
          <dd>
            <Avatar name="Mira Tan" />
            Mira Tan
          </dd>
          <dt>Project</dt>
          <dd>
            <Project id="website" />
          </dd>
        </dl>
        <div className={part(0)}>
          <h4>
            Checklist <span>1 of 3</span>
            <Meter percent={33} />
          </h4>
          <Checklist
            items={[
              ["List hardcoded colors", true],
              ["Check spacing and radii", false],
              ["Map each value to a token", false],
            ]}
          />
        </div>
        <div className={part(1)}>
          <h4>
            Comments <span>2</span>
          </h4>
          <Message name="Jonas Weber" time="9h ago">
            <p>Colors are consistent. Spacing still has hard-coded values in the drawer.</p>
          </Message>
          <Message name="Mira Tan" time="8h ago">
            <p>Good catch. Let’s fix the drawer first.</p>
          </Message>
        </div>
        <div className={part(2)}>
          <h4>
            Files <span>1</span>
          </h4>
          <div className="demo-file">
            <i className="demo-type">PDF</i>
            <div>
              token-inventory.pdf<small>640 KB, added by Jonas</small>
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
