"use client";
import { TASK_STATUS_LABELS } from "@mokara/shared/options";
import { count, plural } from "@mokara/shared/format";
import { useState } from "react";
import Link from "next/link";
import { LineIcon } from "@/components/LineIcon";
import { ReadFailed } from "@/components/ReadFailed";
import { StatusMark } from "@/components/StatusMark";
import type { Analytics, AnalyticsTotals, Progress } from "@/lib/api";
import { ActivityChart } from "./ActivityChart";
import { ActivityTable } from "./ActivityTable";
import { calendarDay } from "./days";
import {
  buckets,
  changeText,
  counted,
  finishFacts,
  isEmpty,
  needsAttention,
  periodTotals,
  type Period,
} from "./overview-model";
import { dueText } from "./timeline-model";
import type { Read } from "./use-analytics";

const SHOWN = 6;

export function Overview({
  data,
  progress,
  period,
  today,
  openId,
  onOpen,
  onTimeline,
}: {
  data: Analytics;
  progress: Read<Progress>;
  period: Period;
  today: number;
  openId?: string;
  onOpen: (id: string) => void;
  onTimeline: () => void;
}) {
  const [table, setTable] = useState(false);
  const bars = buckets(data, period);
  const totals = periodTotals(data, period);
  if (isEmpty(data))
    return (
      <div className="work-none">
        <h2>Nothing to show yet</h2>
        <p>
          Analytics fills in as your team adds tasks and finishes them. Give tasks a due date to see
          them on the timeline.
        </p>
        <Link className="app-button" href="/tasks">
          Go to Tasks
        </Link>
      </div>
    );
  const tasks = progress.data?.tasks;
  const facts = tasks && finishFacts(tasks, period, today);
  return (
    <>
      <div className="analytics-sum">
        <div className="analytics-lead">
          <h2>
            <b>{totals.finished}</b> {plural(totals.finished, "task")} finished
          </h2>
          <p>{changeText(totals.change, period)}</p>
        </div>
        <dl className="analytics-facts">
          <div>
            <dt>New tasks</dt>
            <dd>{totals.created}</dd>
          </div>
          {facts && facts.finished > 0 && (
            <div>
              <dt>Met their deadline</dt>
              <dd>
                {facts.met} of {facts.finished}
              </dd>
            </div>
          )}
          {facts && facts.usual !== null && (
            <div>
              <dt>Usual time to finish</dt>
              <dd>{facts.usual === 0 ? "Same day" : count(facts.usual, "day")}</dd>
            </div>
          )}
        </dl>
      </div>
      <div className="analytics-key">
        <span data-series="created">
          <i />
          New
        </span>
        <span data-series="finished">
          <i />
          Finished
        </span>
        <div className="analytics-view" role="group" aria-label="Show as">
          <button
            type="button"
            aria-label="Chart"
            aria-pressed={!table}
            onClick={() => setTable(false)}
          >
            <LineIcon name="bars" size={17} weight={2.4} />
          </button>
          <button
            type="button"
            aria-label="Table"
            aria-pressed={table}
            onClick={() => setTable(true)}
          >
            <LineIcon name="list" size={17} weight={2} />
          </button>
        </div>
      </div>
      {table ? (
        <ActivityTable bars={bars} today={today} />
      ) : (
        <ActivityChart key={period} bars={bars} today={today} />
      )}
      <div className="analytics-pair">
        <Attention progress={progress} {...{ today, openId, onOpen, onTimeline }} />
        <Today totals={data.totals} />
      </div>
    </>
  );
}

function Attention({
  progress,
  today,
  openId,
  onOpen,
  onTimeline,
}: {
  progress: Read<Progress>;
  today: number;
  openId?: string;
  onOpen: (id: string) => void;
  onTimeline: () => void;
}) {
  const tasks = progress.data && needsAttention(progress.data.tasks, today);
  return (
    <section>
      <h3>
        Needs attention
        {tasks && tasks.length > 0 && <span>{tasks.length}</span>}
      </h3>
      {!tasks ? (
        progress.error && <ReadFailed message={progress.error.message} onRetry={progress.refresh} />
      ) : tasks.length === 0 ? (
        <p className="analytics-quiet">Nothing is late or due in the next 7 days.</p>
      ) : (
        <ul className="attention">
          {tasks.slice(0, SHOWN).map((task) => {
            const due = calendarDay(task.due_date);
            return (
              <li key={task.id}>
                <button
                  type="button"
                  data-open={task.id === openId || undefined}
                  onClick={() => onOpen(task.id)}
                >
                  <StatusMark status={task.status} />
                  <b>{task.title}</b>
                  <em data-late={due < today || undefined}>{dueText(due, today)}</em>
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {progress.data && progress.data.tasks.length > 0 && (
        <button type="button" className="analytics-link" onClick={onTimeline}>
          {tasks && tasks.length > SHOWN
            ? `See ${tasks.length - SHOWN} more on the timeline`
            : "See the timeline"}
        </button>
      )}
    </section>
  );
}

function Today({ totals }: { totals: AnalyticsTotals }) {
  const all = counted(totals);
  const parts = [
    { id: "done", label: TASK_STATUS_LABELS.done, value: totals.completed },
    { id: "active", label: TASK_STATUS_LABELS.in_progress, value: totals.in_progress },
    { id: "todo", label: TASK_STATUS_LABELS.todo, value: totals.open },
  ];
  return (
    <section>
      <h3>All tasks today</h3>
      <p className="today-total">
        <b>{totals.completed}</b> of {all} done
      </p>
      {all > 0 && (
        <div className="today-bar" aria-hidden="true">
          {parts
            .filter((part) => part.value > 0)
            .map((part) => (
              <i key={part.id} data-part={part.id} style={{ flexGrow: part.value }} />
            ))}
        </div>
      )}
      <dl className="today-key">
        {parts.map((part) => (
          <div key={part.id}>
            <dt>
              <i data-part={part.id} />
              {part.label}
            </dt>
            <dd>{part.value}</dd>
          </div>
        ))}
        {totals.canceled > 0 && (
          <div className="is-left-out">
            <dt>{TASK_STATUS_LABELS.canceled}, not counted</dt>
            <dd>{totals.canceled}</dd>
          </div>
        )}
      </dl>
    </section>
  );
}
