"use client";

import { TASK_STATUS_LABELS } from "@mokara/shared/options";
import type { CSSProperties } from "react";
import { Group } from "@/components/site/SiteApp";
import { SiteIcon } from "@/components/site/SiteIcons";
import { Status } from "@/components/site/SiteMarks";

// The look of Analytics > Timeline, with example work. Public pages cannot load
// the signed-in app's styles, so a change there needs the same change here.
//
// Days are December dates: 0 is November 30 and 32 is January 1.
const TODAY = 23;
const FIRST = TODAY - 30;
const LAST = TODAY + 30;

type Row = {
  name: string;
  size: number;
  planned: number;
  started?: number;
  due: number;
  finished?: number;
  /** A deadline it had before. */
  moved?: number;
  /** Also in the short list phones get. */
  short?: boolean;
};

const GROUPS: { title: string; rows: Row[] }[] = [
  {
    title: "Late",
    rows: [
      {
        name: "Fix search on small screens",
        size: 2,
        planned: 14,
        started: 15,
        due: 22,
        short: true,
      },
    ],
  },
  {
    title: TASK_STATUS_LABELS.in_progress,
    rows: [
      { name: "Audit design tokens", size: 3, planned: 17, started: 18, due: 23, short: true },
      { name: "Review the welcome screen", size: 1, planned: 20, started: 21, due: 24 },
      {
        name: "Q3 brand deck for review",
        size: 2,
        planned: 14,
        started: 16,
        due: 27,
        moved: 24,
        short: true,
      },
    ],
  },
  {
    title: TASK_STATUS_LABELS.todo,
    rows: [
      { name: "Set up crash reporting", size: 3, planned: 25, due: 28, short: true },
      { name: "Write onboarding emails", size: 2, planned: 28, due: 31 },
    ],
  },
  {
    title: TASK_STATUS_LABELS.done,
    rows: [
      {
        name: "Update pricing page copy",
        size: 2,
        planned: 10,
        started: 12,
        due: 21,
        finished: 20,
        short: true,
      },
      { name: "Ship color tokens v2", size: 4, planned: 8, started: 9, due: 20, finished: 18 },
    ],
  },
];

const isLate = (row: Row) => row.finished === undefined && row.due < TODAY;
const statusOf = (row: Row) =>
  row.finished !== undefined ? "done" : row.started !== undefined ? "going" : "todo";

/** The plan first, so the work is drawn over it. `to` is the day after the bar. */
function barsOf({ planned, started, due, finished }: Row) {
  const bars = [{ kind: "planned", from: planned, to: Math.min(finished ?? due, due) + 1 }];
  if (finished !== undefined)
    bars.push({ kind: "done", from: started ?? planned, to: finished + 1 });
  else {
    if (started !== undefined)
      bars.push({ kind: "active", from: started, to: Math.min(TODAY, due) + 1 });
    if (due < TODAY) bars.push({ kind: "late", from: due + 1, to: TODAY + 1 });
  }
  return bars;
}

const KEY = [
  ["active", TASK_STATUS_LABELS.in_progress],
  ["planned", "Planned"],
  ["late", "Late"],
  ["done", TASK_STATUS_LABELS.done],
  ["due", "Deadline"],
  ["moved", "Earlier deadline"],
] as const;

function Key({ items }: { items: readonly (readonly [string, string])[] }) {
  return (
    <div className="plan-key" aria-hidden="true">
      {items.map(([kind, label]) => (
        <span key={kind}>
          <i data-kind={kind} />
          {label}
        </span>
      ))}
    </div>
  );
}

export function HomeTimeline() {
  return (
    <>
      <FullTimeline />
      <ShortTimeline />
    </>
  );
}

const days = (count: number) => `calc(var(--day) * ${count})`;
const at = (day: number) => ({ left: days(day - FIRST) });
const everyWeek = (from: number) =>
  Array.from({ length: Math.floor((LAST - from) / 7) + 1 }, (_, index) => from + index * 7);

const MONTHS = [
  { name: "Nov", from: FIRST, to: 1 },
  { name: "Dec", from: 1, to: 32 },
  { name: "Jan", from: 32, to: LAST + 1 },
];
/** Next to today's own number there is no room for another. */
const MONDAYS = everyWeek(-7).filter((day) => Math.abs(day - TODAY) > 1);
const SATURDAYS = everyWeek(-2);
const dateIn = (day: number) => (day < 1 ? day + 30 : day > 31 ? day - 31 : day);

/** The chart is wider than its card, so it opens with today in view. */
function showToday(node: HTMLDivElement | null) {
  const names = node?.querySelector<HTMLElement>(".plan-axis > span");
  const today = node?.querySelector<HTMLElement>(".plan-axis .is-today");
  if (!node || !names || !today) return;
  node.scrollLeft = today.offsetLeft - (node.clientWidth - names.offsetWidth) * 0.56;
}

function FullTimeline() {
  return (
    <div className="demo-card plan-full">
      <div
        className="plan"
        ref={showToday}
        tabIndex={0}
        role="group"
        aria-label="Example timeline"
        style={{ "--days": LAST - FIRST + 1, "--now": TODAY - FIRST } as CSSProperties}
      >
        <div className="plan-sheet">
          <div className="plan-axis" aria-hidden="true">
            <span />
            <div>
              {MONTHS.map(({ name, from, to }) => (
                <div key={name} style={{ ...at(from), width: days(to - from) }}>
                  <b>{name}</b>
                </div>
              ))}
              {MONDAYS.map((day) => (
                <em key={day} style={at(day)}>
                  {dateIn(day)}
                </em>
              ))}
              <em className="is-today" style={at(TODAY)}>
                {TODAY}
              </em>
            </div>
          </div>
          {SATURDAYS.map((day) => (
            <div
              key={day}
              className="plan-weekend"
              style={{ left: `calc(var(--names) + ${days(day - FIRST)})` }}
            />
          ))}
          <div className="plan-now" />
          {GROUPS.map((group) => (
            <Group key={group.title} title={group.title} note={group.rows.length}>
              {group.rows.map((row) => (
                <div className="plan-row" key={row.name}>
                  <span className="plan-name">
                    <Status value={statusOf(row)} />
                    <b>{row.name}</b>
                    <small aria-hidden="true">{row.size}</small>
                    <span className="sr-only">{`, ${statusText(row)}`}</span>
                  </span>
                  <Track row={row} />
                </div>
              ))}
            </Group>
          ))}
        </div>
      </div>
      <Key items={KEY} />
    </div>
  );
}

function Track({ row }: { row: Row }) {
  return (
    <span className="plan-track" aria-hidden="true">
      {barsOf(row).map(({ kind, from, to }) => (
        <i key={kind} data-kind={kind} style={{ ...at(from), width: days(to - from) }} />
      ))}
      {row.moved !== undefined && <i data-kind="moved" style={at(row.moved + 1)} />}
      <i data-kind="due" style={at(row.due + 1)} />
      {row.finished !== undefined && (
        <i data-kind="tick" style={at(row.finished + 1)}>
          <SiteIcon name="tick" size={12} weight={3.4} />
        </i>
      )}
      {isLate(row) && <small style={at(TODAY + 1)}>{statusText(row)}</small>}
    </span>
  );
}

function statusText(row: Row) {
  if (row.finished !== undefined) return `Done Dec ${row.finished}`;
  if (row.due < TODAY) return `${TODAY - row.due} day late`;
  return row.due === TODAY ? "Due today" : `Due Dec ${row.due}`;
}

/** Phones see December 10 to 31, which fits without scrolling. */
const SHORT_FIRST = 10;
const SHORT_DAYS = 22;
const share = (count: number) => `${((count / SHORT_DAYS) * 100).toFixed(2)}%`;
const shortAt = (day: number) => ({ left: share(day - SHORT_FIRST) });

function ShortTimeline() {
  return (
    <div
      className="demo-card plan-short"
      role="group"
      aria-label="Example timeline"
      style={{ "--now": share(TODAY + 1 - SHORT_FIRST) } as CSSProperties}
    >
      <div className="plan-dates" aria-hidden="true">
        <span>Dec 10</span>
        <span style={shortAt(17.5)}>17</span>
        <span className="is-today" style={shortAt(TODAY + 1)}>
          Today
        </span>
        <span>31</span>
      </div>
      {GROUPS.map((group) => (
        <div key={group.title}>
          <h3>{group.title}</h3>
          <ul>
            {group.rows
              .filter((row) => row.short)
              .map((row) => (
                <li key={row.name}>
                  <div>
                    <Status value={statusOf(row)} />
                    <b>{row.name}</b>
                    <span data-late={isLate(row) || undefined}>{statusText(row)}</span>
                  </div>
                  <div className="plan-lane" aria-hidden="true">
                    {barsOf(row).map(({ kind, from, to }) => (
                      <i
                        key={kind}
                        data-kind={kind}
                        style={{ ...shortAt(from), width: share(to - from) }}
                      />
                    ))}
                  </div>
                </li>
              ))}
          </ul>
        </div>
      ))}
      <Key items={KEY.slice(0, 4)} />
    </div>
  );
}
