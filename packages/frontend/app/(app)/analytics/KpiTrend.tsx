"use client";
import { useState } from "react";
import { goalValue, type KpiGoal, type KpiGoalReview } from "@/lib/kpi-goals";
import { calendarDay, dayName } from "./days";
import { useWidth } from "@/hooks/use-width";

const HEIGHT = 190;
const TOP = 22;
const FOOT = 24;
const SIDE = 10;

/** The recorded values from the starting point towards the target. */
export function KpiTrend({
  goal,
  observations,
  today,
}: {
  goal: KpiGoal;
  /** Newest first, as the API sends them. */
  observations: KpiGoalReview["observations"];
  today: string;
}) {
  const [ref, width] = useWidth();
  const [picked, setPicked] = useState<string | null>(null);
  const start = calendarDay(goal.start_date);
  const end = Math.max(start + 1, calendarDay(goal.end_date));
  const now = calendarDay(today);
  const base = Number(goal.baseline);
  const target = Number(goal.target);
  const rows = observations.toReversed();
  const values = [base, target, ...rows.map((row) => Number(row.value))];
  const low = Math.min(...values);
  const span = Math.max(...values) - low || 1;
  const x = (day: number) => 2 + ((day - start) / (end - start)) * (width - 2 - SIDE);
  const y = (value: number) => TOP + (1 - (value - low) / span) * (HEIGHT - TOP - FOOT);
  const points = rows.map((row) => ({
    row,
    x: x(calendarDay(row.observed_on)),
    y: y(Number(row.value)),
  }));
  const line = [{ x: x(start), y: y(base) }, ...points]
    .map((point, index) => `${index ? "L" : "M"}${point.x} ${point.y}`)
    .join("");
  const latest = points.at(-1);
  const open = points.find((point) => point.row.id === picked);
  // Under the line when values fall towards it, unless the dates are there.
  const under = target <= base && y(target) + 17 < HEIGHT - FOOT;
  return (
    <div ref={ref} className="kpi-trend">
      {width > 0 && latest && (
        <svg
          width={width}
          height={HEIGHT}
          role="img"
          aria-label={`From ${goalValue(goal, goal.baseline)} to ${goalValue(goal, latest.row.value)}. Target ${goalValue(goal, goal.target)}. Each check-in is listed below.`}
          onPointerLeave={() => setPicked(null)}
        >
          <line className="start" x1="0" x2={width} y1={y(base)} y2={y(base)} />
          <line className="target" x1="0" x2={width} y1={y(target)} y2={y(target)} />
          <text className="target-name" x="0" y={y(target) + (under ? 17 : -8)}>
            Target {goalValue(goal, goal.target)}
          </text>
          <path className="area" d={`${line}L${latest.x} ${y(base)}L${x(start)} ${y(base)}Z`} />
          <path className="line" d={line} />
          {points.map((point) => (
            <g key={point.row.id}>
              <circle className="dot" cx={point.x} cy={point.y} r={point === latest ? 5.5 : 4} />
              <circle
                className="reach"
                cx={point.x}
                cy={point.y}
                r="16"
                onPointerEnter={() => setPicked(point.row.id)}
              />
            </g>
          ))}
          <text x="0" y={HEIGHT - 2}>
            {dayName(start, now)}
          </text>
          <text x={width} y={HEIGHT - 2} textAnchor="end">
            {dayName(end, now)}
          </text>
        </svg>
      )}
      {open && (
        <div
          className="chart-tip is-above"
          style={{ left: Math.max(76, Math.min(width - 76, open.x)), top: open.y - 14 }}
        >
          <strong>{goalValue(goal, open.row.value)}</strong>
          <p>
            {dayName(calendarDay(open.row.observed_on), now)}, {open.row.author_name}
          </p>
        </div>
      )}
    </div>
  );
}
