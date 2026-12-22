"use client";

import { useState, type ReactNode } from "react";
import {
  Bars,
  SiteBoard,
  Status,
  swatch,
  type SitePriority,
  type SiteStatus,
} from "@/components/site/SiteBoard";
import { SiteIcon } from "@/components/site/SiteIcons";
import { useTimedSteps } from "@/hooks/useTimedSteps";
import { SITE_DEMO } from "@/lib/motion";

const PROJECTS = {
  website: ["#6366f1", "Website Redesign"],
  mobile: ["#0ea5e9", "Mobile App"],
  brand: ["#f59e0b", "Brand Refresh"],
  onboarding: ["#db2777", "Onboarding"],
} as const;

type Task = {
  id: string;
  title: string;
  priority: SitePriority;
  project: keyof typeof PROJECTS;
};

const TODO: Task[] = [
  { id: "E0FF11", title: "Spike: local-first sync", priority: "medium", project: "mobile" },
  { id: "5E7108", title: "Write onboarding emails", priority: "low", project: "brand" },
  { id: "677BA9", title: "Set up crash reporting", priority: "medium", project: "mobile" },
  { id: "6A4973", title: "Fix flaky E2E suite on CI", priority: "high", project: "mobile" },
];
const GOING: Task[] = [
  { id: "E14314", title: "Q3 brand deck for review", priority: "low", project: "brand" },
  { id: "BF851C", title: "Audit design tokens", priority: "high", project: "website" },
];
const REVIEW: Task = {
  id: "91C2D7",
  title: "Review the welcome screen",
  priority: "medium",
  project: "onboarding",
};
const CREATED: Task = {
  id: "A7D20E",
  title: "Make the first five minutes effortless",
  priority: "medium",
  project: "onboarding",
};

const SCENARIOS = [
  {
    label: "Create",
    ask: "Add a task to improve onboarding, and create a GitHub issue for it.",
    log: ["Created the task in Atlas Studio", "Published issue #42"],
    reply: "Done. It’s at the top of Todo, with the GitHub issue linked.",
  },
  {
    label: "Catch up",
    ask: "What should our team focus on this week?",
    log: ["Read 7 active tasks"],
    reply:
      "Two need attention: the flaky E2E suite and the design token audit. Both are high priority.",
  },
  {
    label: "Finish",
    ask: "Mark the welcome screen review as done.",
    log: ["Moved the task to Done"],
    reply: "Done. Your team can see it now.",
  },
];

function Row({
  task,
  status,
  className = "",
  children,
}: {
  task: Task;
  status: SiteStatus;
  className?: string;
  children?: ReactNode;
}) {
  const [color, project] = PROJECTS[task.project];
  return (
    <div className={`site-row ${className}`}>
      <Bars priority={task.priority} />
      <span className="site-id">{task.id}</span>
      <Status value={status} />
      <span className="site-t">{task.title}</span>
      {children ?? (
        <span className="site-p">
          <i style={swatch(color)} />
          {project}
        </span>
      )}
    </div>
  );
}

function Group({ title, count, children }: { title: string; count: number; children: ReactNode }) {
  return (
    <>
      <div className="site-group">
        {title} <span>{count}</span>
      </div>
      {children}
    </>
  );
}

/** Hero demo: a request on the right changes the board on the left. */
export function HomeStage() {
  const [active, setActive] = useState(0);
  const scenario = SCENARIOS[active];
  const { step, play } = useTimedSteps(scenario.log.length + 1, SITE_DEMO.board);
  const acted = step > 0;
  const created = active === 0 && acted;
  const focused = active === 1 && acted;
  const finished = active === 2 && acted;
  const highlight = (task: Task) => (focused && task.priority === "high" ? "site-hit" : "");

  return (
    <div className="site-stage">
      <SiteBoard
        focused={focused}
        tabs={
          <div className="site-seg">
            <span className="site-on">Active</span>
            <span>Today</span>
            <span>This week</span>
            <span>Done</span>
          </div>
        }
      >
        <Group title="Todo" count={created ? 5 : 4}>
          {created && (
            <Row task={CREATED} status="todo" className="site-hit site-new">
              <span className="site-gh">Issue #42</span>
            </Row>
          )}
          {TODO.map((task) => (
            <Row key={task.id} task={task} status="todo" className={highlight(task)} />
          ))}
        </Group>
        <Group title="In progress" count={finished ? 2 : 3}>
          {GOING.map((task) => (
            <Row key={task.id} task={task} status="going" className={highlight(task)} />
          ))}
          {!finished && <Row task={REVIEW} status="going" />}
        </Group>
        {finished && (
          <Group title="Done" count={1}>
            <Row task={REVIEW} status="done" className="site-hit site-done site-new" />
          </Group>
        )}
      </SiteBoard>
      <aside className="site-agent site-night" aria-label="Interactive example">
        <div className="site-agent-top">
          Your agent<span>Connected to Mokara</span>
        </div>
        <div className="site-tabs" role="group" aria-label="Choose an example">
          {SCENARIOS.map((item, index) => (
            <button
              key={item.label}
              type="button"
              aria-pressed={index === active}
              onClick={() => {
                setActive(index);
                play();
              }}
            >
              {item.label}
            </button>
          ))}
        </div>
        <p className="site-say">{scenario.ask}</p>
        <ul className="site-log">
          {scenario.log.map((line, index) => (
            <li key={line} className={step > index ? undefined : "site-wait"}>
              <SiteIcon name="tick" size={14} weight={2.6} />
              {line}
            </li>
          ))}
        </ul>
        <p
          className={`site-reply${step > scenario.log.length ? "" : " site-wait"}`}
          aria-live="polite"
        >
          {scenario.reply}
        </p>
        <footer>Interactive example. You choose the access your agent gets.</footer>
      </aside>
    </div>
  );
}
