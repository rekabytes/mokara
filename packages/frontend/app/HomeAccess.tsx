"use client";

import Link from "next/link";
import { useState } from "react";
import { SiteMark } from "@/components/site/SiteMark";

const PERMISSIONS = [
  {
    title: "Read your work",
    note: "Tasks, projects, comments and progress",
    phrase: "read your work",
    fixed: true,
  },
  {
    title: "Create and update tasks",
    note: "Including steps and comments",
    phrase: "create and update tasks",
  },
  {
    title: "Publish GitHub issues",
    note: "Only in repositories you select",
    phrase: "publish GitHub issues",
  },
  {
    title: "Test your website",
    note: "Runs your website tests in its own browser",
    phrase: "test your website",
  },
  {
    title: "Read files in mDrive",
    note: "In the workspaces you choose",
    phrase: "read files in mDrive",
  },
  { title: "Delete work", note: "Off unless you turn it on", phrase: "delete work" },
];

/** The sentence is written from the switches, so the access reads as plain words. */
export function HomeAccess() {
  const [allowed, setAllowed] = useState([true, true, true, false, false, false]);
  const phrases = PERMISSIONS.filter((_, index) => allowed[index]).map((item) => item.phrase);
  const last = phrases.pop();

  return (
    <div className="site-wrap">
      <div>
        <h2>
          You set the direction.
          <br />
          Your agent takes a step.
        </h2>
        <p className="site-lede">
          Connect the agent you already use. It works inside the access you give it, and you can
          take that back anytime.
        </p>
        <p className="site-can" aria-live="polite">
          Right now this agent can {phrases.length > 0 && `${phrases.join(", ")} and `}
          {last}.
        </p>
        <div className="site-links">
          <Link className="site-link" href="/agents">
            Connect your agent
          </Link>
          <Link className="site-link" href="/agents#tools">
            See what your agent can do
          </Link>
        </div>
      </div>
      <div className="site-conn">
        <div className="site-conn-h">
          <SiteMark />
          <div>
            <b>Claude Code</b>
            <small>Connected to Atlas Studio</small>
          </div>
        </div>
        {PERMISSIONS.map((item, index) => (
          <label key={item.title}>
            <div>
              {item.title}
              <small>{item.note}</small>
            </div>
            <input
              type="checkbox"
              role="switch"
              checked={allowed[index]}
              disabled={item.fixed}
              onChange={(event) => setAllowed(allowed.with(index, event.target.checked))}
            />
          </label>
        ))}
      </div>
    </div>
  );
}
