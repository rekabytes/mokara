"use client";

import { useEffect, useRef } from "react";
import { drawKnit, type KnitBand } from "./knit-pattern";
import "./christmas.css";

/** The knitted background. It goes beside the large Mokara mark it replaces. */
export function Knit({
  band,
  redraw,
}: {
  band: KnitBand;
  /** Changes when something the band is placed against has moved. */
  redraw?: string;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  // Keeps the canvas drawing in step with its size on the page.
  useEffect(() => {
    const node = canvas.current;
    if (!node) return;
    const observer = new ResizeObserver(() => drawKnit(node, band));
    observer.observe(node);
    return () => observer.disconnect();
  }, [band, redraw]);
  return <canvas ref={canvas} className="xmas-knit" data-band={band} aria-hidden="true" />;
}
