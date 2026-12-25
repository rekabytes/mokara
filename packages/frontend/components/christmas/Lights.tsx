"use client";

import type { CSSProperties } from "react";
import { useWidth } from "@/hooks/use-width";
import { taskBulbs } from "@/lib/christmas";
import { cn } from "@/lib/cn";
import "./christmas.css";

const GLASS = ["#e11d48", "#f5a524", "#1f9d57", "#38a3f0"];
const TOP = 3;

/** Bulbs spaced along a wire that hangs in one or more swags. */
function Wire({
  width,
  count,
  lit = count,
  swags = 1,
  sag,
  size,
}: {
  width: number;
  count: number;
  lit?: number;
  swags?: number;
  sag: number;
  size: number;
}) {
  if (!width) return null;
  const span = width / swags;
  const curve = Array.from(
    { length: swags },
    (_, index) => `Q${(index + 0.5) * span} ${TOP + sag * 2} ${(index + 1) * span} ${TOP}`
  ).join("");
  return (
    <svg width={width} height="40">
      <path className="wire" d={`M0 ${TOP}${curve}`} />
      {Array.from({ length: count }, (_, index) => {
        const x = ((index + 0.5) * width) / count;
        const along = (x % span) / span;
        const y = TOP + 4 * sag * along * (1 - along);
        const look = {
          "--c": GLASS[index % GLASS.length],
          "--d": `${((index * 1.37) % 3.6).toFixed(2)}s`,
        } as CSSProperties;
        return (
          <g
            key={index}
            className={index < lit ? "lit" : undefined}
            style={look}
            transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${((index * 37) % 17) - 8}) scale(${size})`}
          >
            <circle className="halo" cy="11" r="12" />
            <path className="glass" d="M-3 5C-6.5 9-5 15.5 0 19.5 5 15.5 6.5 9 3 5Z" />
            <path className="shine" d="M-2.6 8.2c-1 1.8-.9 3.6-.2 5.2l1-.4c-.5-1.5-.5-3 .3-4.5Z" />
            <rect className="cap" x="-3.1" width="6.2" height="5.4" rx="1.2" />
          </g>
        );
      })}
    </svg>
  );
}

/** Across the top of the homepage's example app, from edge to edge. */
export function HeroLights() {
  const [ref, width] = useWidth();
  const small = width <= 900;
  return (
    <span ref={ref} className="xmas-lights xmas-drape is-twinkling" aria-hidden="true">
      <Wire
        width={width}
        count={Math.round(width / (small ? 46 : 58))}
        swags={small ? 2 : 4}
        sag={small ? 9 : 17}
        size={small ? 0.9 : 1.15}
      />
    </span>
  );
}

/** Beside the Tasks title. The title already gives the count in words. */
export function TaskLights({ total, done }: { total: number; done: number }) {
  const [ref, width] = useWidth();
  return (
    <span
      ref={ref}
      className={cn("xmas-lights", done === total && "is-twinkling")}
      aria-hidden="true"
    >
      <Wire width={width} {...taskBulbs(total, done, width)} sag={8} size={0.9} />
    </span>
  );
}
