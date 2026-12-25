"use client";
import { useState } from "react";
import { barName } from "./ActivityTable";
import { dayName } from "./days";
import type { Bucket } from "./overview-model";
import { useWidth } from "@/hooks/use-width";

const HEIGHT = 248;
const LEFT = 26;
const TOP = 8;
const FOOT = 26;
const PLOT = HEIGHT - TOP - FOOT;
const BASE = TOP + PLOT;
/** Room the tooltip needs to the right of its bar. */
const TIP = 180;

/** Up to four round steps, so the axis never shows half a task. */
function scale(bars: Bucket[]) {
  const most = Math.max(1, ...bars.flatMap((bar) => [bar.created, bar.finished]));
  const rough = most / 4;
  const size = 10 ** Math.floor(Math.log10(Math.max(1, rough)));
  const step = [1, 2, 5, 10].map((n) => n * size).find((n) => n >= rough) ?? 1;
  const top = Math.ceil(most / step) * step;
  return { top, ticks: Array.from({ length: top / step + 1 }, (_, index) => index * step) };
}

export function ActivityChart({ bars, today }: { bars: Bucket[]; today: number }) {
  const [ref, width] = useWidth();
  const [picked, setPicked] = useState<number | null>(null);
  const { top, ticks } = scale(bars);
  const slot = (width - LEFT) / bars.length;
  const bar = Math.max(1, Math.min(14, (slot - (slot > 24 ? 8 : 4) - 2) / 2));
  const y = (value: number) => BASE - (value / top) * PLOT;
  const middle = (index: number) => LEFT + (index + 0.5) * slot;
  const every = Math.max(1, Math.ceil(bars.length / Math.max(1, Math.floor((width - LEFT) / 78))));
  const open = picked === null ? undefined : bars[picked];
  const flip = picked !== null && middle(picked) + TIP > width;

  const shape = (x: number, value: number) => {
    if (!value) return undefined;
    const round = Math.min(4, bar / 2);
    const at = Math.min(y(value), BASE - round);
    return `M${x} ${BASE}V${at + round}Q${x} ${at} ${x + round} ${at}H${x + bar - round}Q${x + bar} ${at} ${x + bar} ${at + round}V${BASE}Z`;
  };

  return (
    <div
      ref={ref}
      className="activity-chart"
      tabIndex={0}
      role="group"
      aria-label={`New and finished tasks per ${bars.some((row) => row.from !== row.to) ? "week" : "day"}. Use the arrow keys to read each one.`}
      onPointerMove={(event) => {
        const left = event.clientX - event.currentTarget.getBoundingClientRect().left - LEFT;
        const index = Math.floor(left / slot);
        setPicked(index >= 0 && index < bars.length ? index : null);
      }}
      onPointerLeave={() => setPicked(null)}
      onBlur={() => setPicked(null)}
      onKeyDown={(event) => {
        if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
        event.preventDefault();
        const last = bars.length - 1;
        const by = event.key === "ArrowRight" ? 1 : -1;
        setPicked((old) => (old === null ? last : Math.max(0, Math.min(last, old + by))));
      }}
    >
      {width > 0 && (
        <svg width={width} height={HEIGHT} aria-hidden="true">
          {ticks.map((value) => (
            <g key={value}>
              <line
                className={value ? "grid" : "base"}
                x1={LEFT}
                x2={width}
                y1={y(value)}
                y2={y(value)}
              />
              <text x={LEFT - 10} y={y(value) + 4} textAnchor="end">
                {value}
              </text>
            </g>
          ))}
          {bars.map((row, index) => {
            const last = index === bars.length - 1;
            const x = middle(index);
            return (
              <g key={row.to}>
                {index === picked && (
                  <rect
                    className="picked"
                    x={LEFT + index * slot}
                    y={TOP}
                    width={slot}
                    height={PLOT}
                  />
                )}
                <path className="created" d={shape(x - bar - 1, row.created)} />
                <path className="finished" d={shape(x + 1, row.finished)} />
                {(bars.length - 1 - index) % every === 0 && (
                  <text
                    className={last ? "now" : undefined}
                    x={last ? width : x}
                    y={HEIGHT - 4}
                    textAnchor={last ? "end" : index ? "middle" : "start"}
                  >
                    {last && row.to === today && row.from === row.to
                      ? "Today"
                      : dayName(row.from, today)}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      )}
      <div
        className="chart-tip"
        role="status"
        hidden={!open}
        style={
          picked === null
            ? undefined
            : flip
              ? { right: width - middle(picked) + 14 }
              : { left: middle(picked) + 14 }
        }
      >
        {open && (
          <>
            <strong>{barName(open, today)}</strong>
            <p data-series="created">
              <i />
              <b>{open.created}</b>new
            </p>
            <p data-series="finished">
              <i />
              <b>{open.finished}</b>finished
            </p>
          </>
        )}
      </div>
    </div>
  );
}
