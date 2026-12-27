"use client";
import { TASK_STATUS_LABELS } from "@mokara/shared/options";
import { count, monthName } from "@mokara/shared/format";
import {
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type Ref,
} from "react";
import Link from "next/link";
import { LineIcon } from "@/components/LineIcon";
import { SizeBadge } from "@/components/SizeBadge";
import { StatusMark } from "@/components/StatusMark";
import type { ProgressTask } from "@/lib/api";
import { dateOf, dayName } from "./days";
import { axis, groupTasks, lane, type GroupId, type Lane } from "./timeline-model";

export type TimelineHandle = { today: () => void; move: (days: number) => void };

/** Finished work piles up, so it starts with the latest. */
const FINISHED_SHOWN = 20;

/** One bar per task on a shared calendar. Sizes live in analytics.css: `--day`
 * is one day's width, `--names` the column of titles. */
export function Timeline({
  ref,
  tasks,
  today,
  openId,
  onOpen,
}: {
  ref: Ref<TimelineHandle>;
  tasks: ProgressTask[];
  today: number;
  openId?: string;
  onOpen: (id: string) => void;
}) {
  const scroller = useRef<HTMLDivElement>(null);
  const [closed, setClosed] = useState<ReadonlySet<GroupId>>(new Set());
  const [all, setAll] = useState(false);
  const lanes = useMemo(
    () => new Map(tasks.map((task) => [task.id, lane(task, today)])),
    [tasks, today]
  );
  const groups = useMemo(() => groupTasks(tasks, today), [tasks, today]);
  const { first, last } = useMemo(() => axis([...lanes.values()], today), [lanes, today]);

  const size = (name: string) =>
    scroller.current
      ? parseFloat(getComputedStyle(scroller.current).getPropertyValue(name)) || 0
      : 0;
  const goToday = (behavior: ScrollBehavior) => {
    const node = scroller.current;
    if (!node) return;
    const room = node.clientWidth - size("--names");
    node.scrollTo({ left: (today - first) * size("--day") - room * 0.56, behavior });
  };
  useImperativeHandle(ref, () => ({
    today: () => goToday("smooth"),
    move: (days) => scroller.current?.scrollBy({ left: days * size("--day"), behavior: "smooth" }),
  }));
  // The scroll position belongs to the DOM: start with today in view.
  useLayoutEffect(() => {
    goToday("instant");
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, when it opens
  }, []);

  if (tasks.length === 0)
    return (
      <div className="work-scroll">
        <div className="work-none">
          <h2>No tasks with a due date</h2>
          <p>
            Give a task a due date and it appears here, from the day it’s planned to start to the
            day it’s due.
          </p>
          <Link className="app-button" href="/tasks">
            Go to Tasks
          </Link>
        </div>
      </div>
    );

  return (
    <div
      ref={scroller}
      className="work-scroll timeline"
      style={{ "--days": last - first + 1, "--now": today - first } as CSSProperties}
    >
      <div className="timeline-sheet">
        <Axis first={first} last={last} today={today} />
        <div className="timeline-now" />
        {groups.map((group) => {
          const open = !closed.has(group.id);
          const rows =
            group.id === "done" && !all ? group.tasks.slice(0, FINISHED_SHOWN) : group.tasks;
          return (
            <section key={group.id} aria-label={group.label}>
              <button
                type="button"
                className="work-group"
                aria-expanded={open}
                onClick={() =>
                  setClosed((old) => {
                    const next = new Set(old);
                    if (!next.delete(group.id)) next.add(group.id);
                    return next;
                  })
                }
              >
                <LineIcon name="chevron" size={14} weight={2.2} />
                {group.label}
                <span>{group.tasks.length}</span>
              </button>
              {open &&
                rows.map((task) => {
                  const item = lanes.get(task.id);
                  return (
                    item && (
                      <button
                        key={task.id}
                        type="button"
                        className="timeline-row"
                        data-open={task.id === openId || undefined}
                        onClick={() => onOpen(task.id)}
                      >
                        <span className="timeline-name">
                          <StatusMark status={task.status} />
                          <b>{task.title}</b>
                          <SizeBadge size={task.size} />
                          <span className="sr-only">
                            {item.finished === null
                              ? `, due ${dayName(item.due, today)}`
                              : `, finished ${dayName(item.finished, today)}`}
                          </span>
                        </span>
                        <Track item={item} first={first} last={last} />
                      </button>
                    )
                  );
                })}
              {open && rows.length < group.tasks.length && (
                <button type="button" className="timeline-more" onClick={() => setAll(true)}>
                  Show all {group.tasks.length}
                </button>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}

const at = (days: number) => `calc(var(--day) * ${days})`;

function Axis({ first, last, today }: { first: number; last: number; today: number }) {
  const months: { from: number; to: number }[] = [];
  const mondays: number[] = [];
  const saturdays: number[] = [];
  for (let day = first; day <= last; day++) {
    const date = dateOf(day);
    const open = months.at(-1);
    if (!open || date.getUTCDate() === 1) months.push({ from: day, to: day + 1 });
    else open.to = day + 1;
    // Next to today's own number there is no room for another.
    if (date.getUTCDay() === 1 && Math.abs(day - today) > 1) mondays.push(day);
    if (date.getUTCDay() === 6) saturdays.push(day);
  }
  return (
    <>
      <div className="timeline-axis" aria-hidden="true">
        <span />
        <div>
          {months.map(({ from, to }) => (
            <div key={from} style={{ left: at(from - first), width: at(to - from) }}>
              <b>{monthName(dateOf(from), "short", "UTC")}</b>
            </div>
          ))}
          {mondays.map((day) => (
            <em key={day} style={{ left: at(day - first) }}>
              {dateOf(day).getUTCDate()}
            </em>
          ))}
          <em className="is-today" style={{ left: at(today - first) }}>
            {dateOf(today).getUTCDate()}
          </em>
        </div>
      </div>
      {saturdays.map((day) => (
        <div
          key={day}
          className="timeline-weekend"
          style={{ left: `calc(var(--names) + ${at(day - first)})` }}
        />
      ))}
    </>
  );
}

function Track({ item, first, last }: { item: Lane; first: number; last: number }) {
  const inside = (day: number) => day >= first && day <= last;
  return (
    <span className="timeline-track" aria-hidden="true">
      {item.bars.map((bar) => {
        const from = Math.max(bar.from, first);
        const to = Math.min(bar.to, last + 1);
        return (
          to > from && (
            <i
              key={bar.kind}
              data-kind={bar.kind}
              style={{ left: at(from - first), width: at(to - from) }}
            />
          )
        );
      })}
      {item.moved.filter(inside).map((day, index) => (
        <i key={`${day}:${index}`} data-kind="moved" style={{ left: at(day + 1 - first) }} />
      ))}
      {inside(item.due) && <i data-kind="due" style={{ left: at(item.due + 1 - first) }} />}
      {item.finished !== null && inside(item.finished) && (
        <i data-kind="tick" style={{ left: at(item.finished + 1 - first) }}>
          <LineIcon name="tick" size={12} weight={3.4} />
        </i>
      )}
      {item.late > 0 && (
        <small style={{ left: at(item.due + item.late + 1 - first) }}>
          {count(item.late, "day")} late
        </small>
      )}
    </span>
  );
}

const KEY = [
  { kind: "active", label: TASK_STATUS_LABELS.in_progress },
  { kind: "planned", label: "Planned" },
  { kind: "late", label: "Late" },
  { kind: "done", label: TASK_STATUS_LABELS.done },
  { kind: "due", label: "Deadline" },
  { kind: "moved", label: "Earlier deadline" },
];

export function TimelineKey() {
  return (
    <footer className="work-foot timeline-key">
      {KEY.map(({ kind, label }) => (
        <span key={kind}>
          <i data-kind={kind} />
          {label}
        </span>
      ))}
    </footer>
  );
}
