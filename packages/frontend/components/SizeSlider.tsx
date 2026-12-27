"use client";

import { SIZES, sizeOf } from "@mokara/shared/task-sizes";
import { cn } from "@/lib/cn";
import type { CSSProperties } from "react";

/** One scale with five stops. A real range input sits over the drawing, so
 * dragging, arrow keys and screen readers come from the browser. */
export function SizeSlider({
  value,
  onChange,
}: {
  value: number | null;
  onChange: (size: number) => void;
}) {
  return (
    <div
      className="size-slider"
      data-empty={value === null || undefined}
      style={{ "--size": value ?? 1 } as CSSProperties}
    >
      <div className="size-track" aria-hidden="true">
        <u />
        {SIZES.map(({ size }) => (
          <i key={size} data-in={(value !== null && size <= value) || undefined} />
        ))}
        <b>{value}</b>
      </div>
      <input
        type="range"
        min={1}
        max={SIZES.length}
        step={1}
        value={value ?? 1}
        aria-label="Size"
        aria-valuetext={sizeOf(value)?.label ?? "No size"}
        onChange={(event) => onChange(event.currentTarget.valueAsNumber)}
        // With nothing picked the input already sits on the first stop, so
        // choosing that stop changes nothing for the browser to report.
        onClick={(event) => {
          if (value === null) onChange(event.currentTarget.valueAsNumber);
        }}
        onKeyDown={(event) => {
          if (value !== null || !/^(Arrow| $)/.test(event.key)) return;
          event.preventDefault();
          onChange(1);
        }}
      />
      <div className="size-labels">
        {SIZES.map(({ size, short }) => (
          <button
            key={size}
            type="button"
            tabIndex={-1}
            className={cn(size === value && "is-on")}
            onClick={() => onChange(size)}
          >
            {short}
          </button>
        ))}
      </div>
    </div>
  );
}
