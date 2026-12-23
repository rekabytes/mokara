"use client";
import { useCallback, useState } from "react";
import { motion } from "framer-motion";
import { LineIcon } from "@/components/LineIcon";
import { useDialogFocus } from "@/hooks/use-dialog-focus";
import { backdropVariants } from "@/lib/motion";
import type { UatStepResult, UatStepStatus } from "@/lib/uat";
import { ShotPicture } from "./UatStepPanel";
import { STEP_WORDS } from "./uat-model";

export type Shot = {
  position: number;
  action: string;
  status: UatStepStatus;
  src: string;
  url: string | null;
  box: UatStepResult["box"];
};
type Size = { width: number; height: number };

const ZOOMS = [
  { id: "fit", label: "Fit" },
  { id: 1, label: "100%" },
  { id: 2, label: "200%" },
] as const;
type Zoom = (typeof ZOOMS)[number]["id"];

/** Fit never enlarges past 2×, so small captures stay readable without going soft. */
const FIT_MAX = 2;

/** One screenshot over the whole window, with the other steps one arrow away. */
export function UatShotViewer({
  shots,
  shot,
  total,
  onMove,
  onClose,
}: {
  shots: Shot[];
  shot: Shot;
  total: number;
  onMove: (position: number) => void;
  onClose: () => void;
}) {
  const focus = useDialogFocus();
  const [zoom, setZoom] = useState<Zoom>("fit");
  const [room, setRoom] = useState<Size | null>(null);
  const [sizes, setSizes] = useState<Record<string, Size>>({});
  const stage = useCallback((node: HTMLElement | null) => {
    if (!node) return;
    const style = getComputedStyle(node);
    const measure = () =>
      setRoom({
        width: node.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight),
        height: node.clientHeight - parseFloat(style.paddingBottom),
      });
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const index = shots.findIndex((item) => item.position === shot.position);
  const before = shots[index - 1];
  const after = shots[index + 1];
  const size = sizes[shot.src];
  const scale =
    zoom !== "fit"
      ? zoom
      : size && room
        ? Math.min(room.width / size.width, room.height / size.height, FIT_MAX)
        : null;

  return (
    <motion.section
      ref={focus}
      data-focus-scope
      role="dialog"
      aria-modal="true"
      aria-labelledby="uat-viewer-title"
      tabIndex={-1}
      className="uat-viewer"
      variants={backdropVariants}
      initial="hidden"
      animate="visible"
      exit="exit"
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.preventDefault();
          onClose();
        }
        // Zoomed in, the arrow keys move the picture.
        if (zoom !== "fit") return;
        if (event.key === "ArrowLeft" && before) onMove(before.position);
        if (event.key === "ArrowRight" && after) onMove(after.position);
      }}
    >
      <header>
        <div>
          <h2 id="uat-viewer-title">{shot.action}</h2>
          <p>
            Step {shot.position} of {total}, {STEP_WORDS[shot.status].toLowerCase()}
          </p>
        </div>
        <div className="uat-zoom" role="group" aria-label="Zoom">
          {ZOOMS.map(({ id, label }) => (
            <button key={id} type="button" aria-pressed={zoom === id} onClick={() => setZoom(id)}>
              {label}
            </button>
          ))}
        </div>
        <button
          type="button"
          className="app-icon-button"
          aria-label="Previous screenshot"
          disabled={!before}
          onClick={() => before && onMove(before.position)}
        >
          <LineIcon name="back" size={19} weight={2} />
        </button>
        <button
          type="button"
          className="app-icon-button"
          aria-label="Next screenshot"
          disabled={!after}
          onClick={() => after && onMove(after.position)}
        >
          <LineIcon name="forward" size={19} weight={2} />
        </button>
        <a
          className="app-icon-button"
          aria-label="Open the original in a new tab"
          title="Open the original"
          href={shot.src}
          target="_blank"
          rel="noreferrer noopener"
        >
          <LineIcon name="external" size={18} />
        </a>
        <button
          type="button"
          data-autofocus
          className="app-icon-button"
          aria-label="Close full size"
          onClick={onClose}
        >
          <LineIcon name="close" size={20} weight={2} />
        </button>
      </header>
      <div
        ref={stage}
        className="uat-viewer-stage"
        tabIndex={0}
        role="region"
        aria-label="Screenshot"
        onClick={(event) => {
          if (event.target === event.currentTarget) onClose();
        }}
      >
        <ShotPicture
          key={shot.src}
          shot={shot}
          width={size && scale ? Math.round(size.width * scale) : undefined}
          onSize={(next) => setSizes((old) => ({ ...old, [shot.src]: next }))}
        />
      </div>
    </motion.section>
  );
}
