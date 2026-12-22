"use client";

import { useTimedSteps } from "@/hooks/useTimedSteps";
import { SITE_DEMO } from "@/lib/motion";

const STAGES = [
  { state: "Ready for agent", title: "Ready for agent", note: "You allow this one task" },
  { state: "Claimed", title: "Claimed by Claude Code", note: "No other agent can take it" },
  { state: "Working", title: "Working on it", note: "14 of 22 screens checked" },
  {
    state: "Finished",
    title: "Results saved",
    note: "9 colors to replace. Your review is next.",
  },
];

export function AgentHandover() {
  const { step, started, play, reset } = useTimedSteps(STAGES.length, SITE_DEMO.handover, false);
  const current = step - 1;

  return (
    <div className="site-wrap">
      <div>
        <h2>Hand over a whole task.</h2>
        <p className="site-lede">
          An agent can only pick up work you’ve marked ready. It reports back as it goes, and the
          task’s status stays yours to change.
        </p>
        <button type="button" className="site-btn site-btn-indigo" onClick={started ? reset : play}>
          {started ? "Start over" : "Mark it ready"}
        </button>
      </div>
      <div className="site-job">
        <div className="site-job-h">
          <span className="site-id">BF851C</span>
          <h3>Audit design tokens</h3>
          <span className="site-state" aria-live="polite">
            {STAGES[current]?.state ?? "Not ready"}
          </span>
        </div>
        <ol>
          {STAGES.map((stage, index) => (
            <li
              key={stage.title}
              className={`${index <= current ? "site-past" : ""}${index === current ? " site-cur" : ""}`}
            >
              <b>{stage.title}</b>
              <span>{stage.note}</span>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}
