"use client";

import { MenuAction, PropertyMenu, type PropertyLook } from "@/components/PropertyMenu";
import { LineIcon } from "@/components/LineIcon";
import { useState } from "react";
import { dueDay, dueText, formatDate } from "./task-format";
import { cn } from "@/lib/cn";

// Single-date picker used for a task's due date. There is deliberately no
// start date: when work actually begins is derived from the task's first
// todo -> in_progress transition (see GET /teams/:id/analytics progress).

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const PRESETS = [
  { label: "Today", days: 0 },
  { label: "Tomorrow", days: 1 },
  { label: "In a week", days: 7 },
];

function toIso(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function DatePicker({
  look,
  value,
  closed = false,
  onChange,
}: {
  look: PropertyLook;
  value: string | null;
  /** The task is finished, so a past date is not late. */
  closed?: boolean;
  onChange: (iso: string | null) => void;
}) {
  // Which month to show is an OFFSET from the month the value falls in, not an
  // absolute month: opening it for another task re-anchors for free, and
  // opening resets it from the click handler.
  const [monthOffset, setMonthOffset] = useState(0);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const selected = value ? dueDay(value) : null;
  const anchor = selected ?? today;
  const month = new Date(anchor.getFullYear(), anchor.getMonth() + monthOffset, 1);
  const lead = (month.getDay() + 6) % 7; // Monday first
  const length = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const due = value ? dueText(value, closed) : null;
  const near = value && due && (due.text === "Today" || due.text === "Tomorrow");
  const is = (a: Date, b: Date | null) => b !== null && toIso(a) === toIso(b);

  return (
    <PropertyMenu
      look={look}
      label="Due date"
      kind="days"
      size="wide"
      empty={!value}
      onOpen={() => setMonthOffset(0)}
      value={
        <>
          <LineIcon name="calendar" />
          {due ? (
            <span className={cn(due.late && "is-late")}>
              {due.text}
              {look === "row" && near && `, ${formatDate(value)}`}
            </span>
          ) : (
            <span>{look === "chip" ? "Due date" : "No date"}</span>
          )}
        </>
      }
    >
      <div className="cal-quick">
        {PRESETS.map(({ label, days }) => {
          const day = new Date(today.getFullYear(), today.getMonth(), today.getDate() + days);
          return (
            <MenuAction
              key={label}
              pressed={is(day, selected)}
              onClick={() => onChange(toIso(day))}
            >
              {label}
            </MenuAction>
          );
        })}
      </div>
      <div className="cal-head">
        <strong aria-live="polite">
          {month.toLocaleDateString(undefined, { month: "long", year: "numeric" })}
        </strong>
        <button
          type="button"
          aria-label="Previous month"
          onClick={() => setMonthOffset((n) => n - 1)}
        >
          <LineIcon name="back" size={17} weight={2} />
        </button>
        <button type="button" aria-label="Next month" onClick={() => setMonthOffset((n) => n + 1)}>
          <LineIcon name="forward" size={17} weight={2} />
        </button>
      </div>
      <div className="cal-days">
        {WEEKDAYS.map((name) => (
          <abbr key={name} title={name}>
            {name.slice(0, 1)}
          </abbr>
        ))}
        {Array.from({ length }, (_, i) => {
          const day = new Date(month.getFullYear(), month.getMonth(), i + 1);
          return (
            <MenuAction
              key={toIso(day)}
              day
              pressed={is(day, selected)}
              label={day.toLocaleDateString(undefined, {
                weekday: "long",
                month: "long",
                day: "numeric",
              })}
              // The first day carries the offset; the rest flow after it.
              className={cn(i === 0 && `cal-from-${lead}`, is(day, today) && "is-today")}
              onClick={() => onChange(toIso(day))}
            >
              {i + 1}
            </MenuAction>
          );
        })}
      </div>
      {value && (
        <>
          <hr />
          <MenuAction onClick={() => onChange(null)}>Remove date</MenuAction>
        </>
      )}
    </PropertyMenu>
  );
}
