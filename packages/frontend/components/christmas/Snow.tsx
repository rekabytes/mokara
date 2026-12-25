"use client";

import { useEffect, useRef } from "react";
import "./christmas.css";

type Flake = { x: number; y: number; radius: number; speed: number; phase: number };

/** Light snow. It stops while out of view, and stays still for readers who ask
 * for reduced motion. */
export function Snow() {
  const canvas = useRef<HTMLCanvasElement>(null);
  // Runs the canvas drawing against its size, its visibility and the clock.
  useEffect(() => {
    const node = canvas.current;
    const pen = node?.getContext("2d");
    if (!node || !pen) return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let flakes: Flake[] = [];
    let frame = 0;
    let last = 0;

    const paint = (now: number) => {
      const seconds = Math.min((now - last) / 1000, 0.05);
      last = now;
      pen.clearRect(0, 0, node.clientWidth, node.clientHeight);
      for (const flake of flakes) {
        flake.y += flake.speed * seconds;
        if (flake.y > node.clientHeight + 4) {
          flake.y = -4;
          flake.x = Math.random() * node.clientWidth;
        }
        pen.globalAlpha = 0.35 + flake.radius * 0.16;
        pen.beginPath();
        pen.arc(
          flake.x + Math.sin(now / 1700 + flake.phase) * 9,
          flake.y,
          flake.radius,
          0,
          Math.PI * 2
        );
        pen.fill();
      }
    };
    const fall = (now: number) => {
      paint(now);
      frame = requestAnimationFrame(fall);
    };

    const size = new ResizeObserver(() => {
      const { clientWidth: width, clientHeight: height } = node;
      const scale = Math.min(window.devicePixelRatio || 1, 2);
      node.width = width * scale;
      node.height = height * scale;
      pen.scale(scale, scale);
      pen.fillStyle = "#fff";
      flakes = Array.from({ length: Math.round(width / 22) }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        radius: 1 + Math.random() * 1.9,
        speed: 14 + Math.random() * 20,
        phase: Math.random() * Math.PI * 2,
      }));
      last = performance.now();
      paint(last);
    });
    const view = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(frame);
      if (!entry.isIntersecting || calm) return;
      last = performance.now();
      frame = requestAnimationFrame(fall);
    });
    size.observe(node);
    view.observe(node);
    return () => {
      cancelAnimationFrame(frame);
      size.disconnect();
      view.disconnect();
    };
  }, []);
  return <canvas ref={canvas} className="xmas-snow" aria-hidden="true" />;
}
