"use client";

import { MenuAction, PropertyMenu, type PropertyLook } from "@/components/PropertyMenu";
import { LineIcon } from "@/components/LineIcon";
import { useState } from "react";
import { dueDay, dueText, formatDate } from "./task-format";
import { cn } from "@/lib/cn";
import { toIso } from "@/lib/task-plan";

// Single-date picker for a task's due date and planned start date. When work
// really began is separate: it comes from the task's first move to in_progress
// (see GET /teams/:id/progress).

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const PRESETS = [
  { label: "Today", days: 0 },
  { label: "Tomorrow", days: 1 },
  { label: "In a week", days: 7 },
];
/** Days from today to the coming Monday, a full week when today is one. */
const toMonday = (today: Date) => (8 - today.getDay()) % 7 || 7;

export function DatePicker({
  kind = "due",
  look,
  value,
  closed = false,
  onChange,
}: {
  kind?: "due" | "start";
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
  const starts = kind === "start";
  // A start date that has passed isn't late.
  const due = value && !starts ? dueText(value, closed) : null;
  const presets = starts
    ? [...PRESETS.slice(0, 2), { label: "Next Monday", days: toMonday(today) }]
    : PRESETS;
  const near = value && due && (due.text === "Today" || due.text === "Tomorrow");
  const is = (a: Date, b: Date | null) => b !== null && toIso(a) === toIso(b);

  return (
    <PropertyMenu
      look={look}
      label={starts ? "Start date" : "Due date"}
      kind="days"
      size="wide"
      empty={!value}
      onOpen={() => setMonthOffset(0)}
      value={
        <>
          <LineIcon name={starts ? "start" : "calendar"} />
          {starts ? (
            <span>
              {look === "chip"
                ? value
                  ? `Starts ${is(today, selected) ? "today" : formatDate(value)}`
                  : "Start date"
                : value
                  ? formatDate(value)
                  : "When created"}
            </span>
          ) : due ? (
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
        {presets.map(({ label, days }) => {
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
