import { Fragment } from "react";
import { swatch } from "@/components/site/SiteBoard";

const TODAY = 6;
const DAYS = Array.from({ length: 14 }, (_, day) => day);

/** Days count from the left edge of the example, starting on the 29th. */
const ROWS = [
  { name: "Ship color tokens v2", color: "#6366f1", first: 0, last: 3, due: 3, state: "done" },
  { name: "Update pricing page copy", color: "#f59e0b", first: 1, last: 4, due: 5, state: "done" },
  { name: "Fix iOS keyboard overlap", color: "#0ea5e9", first: 2, last: 6, due: 4, state: "late" },
  { name: "Audit design tokens", color: "#6366f1", first: 3, last: 8, due: 8, state: "open" },
  { name: "Implement OAuth sign-in", color: "#0ea5e9", first: 4, last: 10, due: 10, state: "open" },
  {
    name: "Q3 brand deck for review",
    color: "#f59e0b",
    first: 5,
    last: 11,
    due: 11,
    state: "open",
  },
  { name: "Set up crash reporting", color: "#0ea5e9", first: 7, last: 11, due: 11, state: "open" },
  { name: "Write onboarding emails", color: "#f59e0b", first: 8, last: 13, due: 13, state: "open" },
];

const KEY = [
  ["site-prog", "In progress"],
  ["site-done", "Completed"],
  ["site-late", "Overdue"],
  ["site-up", "Upcoming"],
  ["site-due", "Deadline"],
];

function cell(row: (typeof ROWS)[number], day: number) {
  const classes = [];
  if (day >= row.first && day <= row.last) {
    if (row.state === "done") classes.push("site-done");
    else if (row.state === "late" && day > row.due) classes.push("site-late");
    else classes.push(day > TODAY ? "site-up" : "site-prog");
  }
  if (day === row.due) classes.push("site-due");
  return classes.join(" ");
}

export function HomeTimeline() {
  return (
    <div className="site-time" tabIndex={0} role="group" aria-label="Example progress timeline">
      <div className="site-tl">
        <div />
        {DAYS.map((day) => (
          <div key={day} className={`site-dh${day === TODAY ? " site-now" : ""}`}>
            {day === TODAY ? "Today" : day < 3 ? 29 + day : day - 2}
          </div>
        ))}
        {ROWS.map((row) => (
          <Fragment key={row.name}>
            <div className="site-nm">
              <i style={swatch(row.color)} />
              <span>{row.name}</span>
            </div>
            {DAYS.map((day) => {
              const state = cell(row, day);
              return (
                <div key={day} className={`site-c${day === TODAY ? " site-now" : ""}`}>
                  {state && <i className={state} />}
                </div>
              );
            })}
          </Fragment>
        ))}
      </div>
      <div className="site-key">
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
