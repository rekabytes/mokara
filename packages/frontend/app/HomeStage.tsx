"use client";

import { useState, type ReactNode } from "react";
import { HeroLights, TaskLights } from "@/components/christmas/Lights";
import {
  AppButton,
  Group,
  Project,
  SiteApp,
  SiteAppList,
  type SiteProject,
} from "@/components/site/SiteApp";
import { SiteIcon } from "@/components/site/SiteIcons";
import { Status, type SiteStatus } from "@/components/site/SiteMarks";
import { useTimedSteps } from "@/hooks/useTimedSteps";
import { SITE_DEMO } from "@/lib/motion";

type Task = { title: string; project: SiteProject; due: string; urgent?: boolean };

const TODO: Task[] = [
  { title: "Fix flaky E2E suite on CI", project: "mobile", due: "1 day late", urgent: true },
  { title: "Set up crash reporting", project: "mobile", due: "Dec 28" },
  { title: "Write onboarding emails", project: "brand", due: "Dec 31" },
  { title: "Spike: local-first sync", project: "mobile", due: "Jan 3" },
];
const GOING: Task[] = [
  { title: "Audit design tokens", project: "website", due: "Today", urgent: true },
  { title: "Q3 brand deck for review", project: "brand", due: "Dec 27" },
];
const REVIEW: Task = { title: "Review the welcome screen", project: "onboarding", due: "Tomorrow" };
const CREATED: Task = {
  title: "Make the first five minutes effortless",
  project: "onboarding",
  due: "Dec 31",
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
      "Two need attention: the flaky E2E suite is a day late, and the design token audit is due today.",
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
  return (
    <div className={`demo-row ${className}`}>
      <Status value={status} />
      <b>{task.title}</b>
      {children ?? (
        <span className="demo-wide">
          <Project id={task.project} />
        </span>
      )}
      <span className={`is-end${task.due.endsWith("late") ? " is-late" : ""}`}>{task.due}</span>
    </div>
  );
}

/** Hero demo: a request on the right changes the board on the left. */
export function HomeStage({ festive }: { festive?: boolean }) {
  const [active, setActive] = useState(0);
  const scenario = SCENARIOS[active];
  const { step, play } = useTimedSteps(scenario.log.length + 1, SITE_DEMO.board);
  const acted = step > 0;
  const created = active === 0 && acted;
  const focused = active === 1 && acted;
  const finished = active === 2 && acted;
  const highlight = (task: Task) => (focused && task.urgent ? "is-hit" : "");

  return (
    <div className="site-stage">
      {festive && <HeroLights />}
      <SiteApp page="tasks">
        <SiteAppList
          title="Tasks"
          count={`${created ? 8 : finished ? 6 : 7} open`}
          ornament={festive && <TaskLights total={created ? 10 : 9} done={finished ? 3 : 2} />}
          action={<AppButton>New task</AppButton>}
          focused={focused}
          tabs={
            <div className="demo-tabs">
              <span className="is-on">Active</span>
              <span>Today</span>
              <span>This week</span>
              <span>Done</span>
              <em>
                Sort by <b>Manual</b>
              </em>
            </div>
          }
        >
          <Group title="Todo" note={created ? 5 : 4}>
            {created && (
              <Row task={CREATED} status="todo" className="is-hit is-new">
                <i className="demo-tag demo-wide">Issue #42</i>
              </Row>
            )}
            {TODO.map((task) => (
              <Row key={task.title} task={task} status="todo" className={highlight(task)} />
            ))}
          </Group>
          <Group title="In progress" note={finished ? 2 : 3}>
            {GOING.map((task) => (
              <Row key={task.title} task={task} status="going" className={highlight(task)} />
            ))}
            {!finished && <Row task={REVIEW} status="going" />}
          </Group>
          {finished && (
            <Group title="Done" note={1}>
              <Row
                task={{ ...REVIEW, due: "Today" }}
                status="done"
                className="is-hit is-done is-new"
              />
            </Group>
          )}
        </SiteAppList>
      </SiteApp>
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
