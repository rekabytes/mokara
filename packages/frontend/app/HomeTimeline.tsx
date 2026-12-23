"use client";

import { Group } from "@/components/site/SiteApp";
import { Status } from "@/components/site/SiteMarks";

/** Days count from December 4. The example's today is December 23. */
const DAYS = 32;
const TODAY = 19;
/** Bars that reach today cover part of its column. */
const NOW = TODAY + 0.4;
const WEEKENDS = [2, 9, 16, 23, 30];
const DATES = [
  [3, "7"],
  [10, "14"],
  [17, "21"],
  [24, "28"],
  [31, "4"],
] as const;

type Row = { name: string; added: number; started?: number; due: number; finished?: number };

const GROUPS: { title: string; rows: Row[] }[] = [
  {
    title: "Late",
    rows: [{ name: "Fix search on small screens", added: 6, started: 11, due: 18 }],
  },
  {
    title: "In progress",
    rows: [
      { name: "Audit design tokens", added: 8, started: 14, due: 19.5 },
      { name: "Q3 brand deck for review", added: 3, started: 12, due: 23 },
      { name: "Review the welcome screen", added: 11, started: 17, due: 20 },
    ],
  },
  {
    title: "Not started",
    rows: [
      { name: "Set up crash reporting", added: 13, due: 24 },
      { name: "Write onboarding emails", added: 15, due: 27 },
    ],
  },
  {
    title: "Finished",
    rows: [
      { name: "Ship color tokens v2", added: 1, started: 5, due: 16, finished: 14 },
      { name: "Update pricing page copy", added: 5, started: 8, due: 17, finished: 16.5 },
    ],
  },
];

const KEY = [
  ["demo-bar is-prog", "In progress"],
  ["demo-bar is-plan", "Planned"],
  ["demo-bar is-late", "Late"],
  ["demo-bar is-fin", "Finished"],
  ["demo-due", "Deadline"],
];

const at = (day: number) => ({ left: `${(day / DAYS) * 100}%` });
const span = (from: number, to: number) => ({
  ...at(from),
  width: `${((to - from) / DAYS) * 100}%`,
});

function Bar({ row }: { row: Row }) {
  const { added, started, due, finished } = row;
  const late = finished === undefined && due < TODAY;
  return (
    <div>
      <i className="demo-wait" style={span(added, started ?? TODAY)} />
      {finished !== undefined ? (
        <>
          <i className="demo-bar is-fin" style={span(started ?? added, finished)} />
          <i className="demo-finish" style={at(finished)}>
            <Status value="done" />
          </i>
        </>
      ) : (
        <>
          {started !== undefined && (
            <i className="demo-bar is-prog" style={span(started, late ? due : NOW)} />
          )}
          <i
            className={`demo-bar ${late ? "is-late" : "is-plan"}`}
            style={late ? span(due, NOW) : span(NOW, due)}
          />
          {late && (
            <i className="demo-late-label" style={at(NOW)}>
              1 day late
            </i>
          )}
        </>
      )}
      <i className="demo-due" style={at(due)} />
    </div>
  );
}

/** On a narrow screen the chart scrolls, so it opens near today. */
function showToday(element: HTMLDivElement | null) {
  const today = element?.querySelector<HTMLElement>(".demo-days .is-now");
  if (!element || !today) return;
  const days = today.parentElement as HTMLElement;
  element.scrollLeft = days.offsetLeft + today.offsetLeft - element.clientWidth * 0.72;
}

export function HomeTimeline() {
  return (
    <div className="demo-card">
      <div
        className="demo-timeline"
        ref={showToday}
        tabIndex={0}
        role="group"
        aria-label="Example timeline"
      >
        <div>
          <div className="demo-days">
            {WEEKENDS.map((day) => (
              <i key={day} style={span(day - 0.5, Math.min(day + 1.5, DAYS))} />
            ))}
            <i className="is-now" style={at(TODAY)} />
          </div>
          <div className="demo-line demo-dates">
            <span />
            <div>
              <b style={at(0)}>Dec</b>
              <b style={at(28)}>Jan</b>
              {DATES.map(([day, label]) => (
                <i key={day} style={at(day)}>
                  {label}
                </i>
              ))}
              <i className="is-now" style={at(TODAY)}>
                23
              </i>
            </div>
          </div>
          {GROUPS.map((group) => (
            <Group key={group.title} title={group.title} note={group.rows.length}>
              {group.rows.map((row) => (
                <div className="demo-line" key={row.name}>
                  <span>
                    <Status
                      value={
                        row.finished !== undefined
                          ? "done"
                          : row.started !== undefined
                            ? "going"
                            : "todo"
                      }
                    />
                    <span>{row.name}</span>
                  </span>
                  <Bar row={row} />
                </div>
              ))}
            </Group>
          ))}
        </div>
      </div>
      <div className="demo-key">
        {KEY.map(([className, label]) => (
          <span key={label}>
            <i className={className} />
            {label}
          </span>
        ))}
      </div>
    </div>
  );
}
