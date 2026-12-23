"use client";

import { useState, type ReactNode } from "react";
import { SizeSlider } from "@/components/SizeSlider";
import { longDate, suggestedDue, todayIso } from "@/lib/task-plan";

/** Pictures for the big releases, by version. A release without one gets the
 * purple cover, so most need nothing here. */
export const RELEASE_PICTURES: Record<
  string,
  {
    top: ReactNode;
    /** Drawn under one of the changes, by its place in the list. */
    under?: Record<number, ReactNode>;
  }
> = {
  "0.2.29": { top: <TrySize />, under: { 2: <PlanAndWork /> } },
};

function TrySize() {
  const [size, setSize] = useState(3);
  const due = suggestedDue(size, null);
  return (
    <div className="release-picture">
      <div>
        <b>Size</b>
        <SizeSlider value={size} onChange={setSize} />
        <p className="size-note">
          Starts <b>today</b>, due <b>{due === todayIso() ? "today" : longDate(due)}</b>. Weekends
          are skipped.
        </p>
      </div>
    </div>
  );
}

const DAYS = [21, 22, 23, 24, 25, 26, 27, 28];

function PlanAndWork() {
  return (
    <div
      className="release-timeline"
      role="img"
      aria-label="A task planned from the 21st and started on the 23rd"
    >
      <div className="release-timeline-days">
        {DAYS.map((day) => (
          <span key={day}>{day}</span>
        ))}
      </div>
      <div className="release-timeline-bars">
        <i data-kind="planned" />
        <i data-kind="active" />
        <i data-kind="due" />
      </div>
      <div className="release-timeline-key">
        <span>
          <i data-kind="planned" />
          Planned
        </span>
        <span>
          <i data-kind="active" />
          In progress
        </span>
      </div>
    </div>
  );
}
