"use client";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { UatStepResult, UatStepStatus } from "@/lib/uat";
import { ShotOutline } from "./UatStepPanel";

export type Shot = {
  position: number;
  action: string;
  status: UatStepStatus;
  src: string;
  url: string | null;
  box: UatStepResult["box"];
};

type Zoom = "fit" | 1 | 2;
const ZOOMS: Zoom[] = ["fit", 1, 2];
const ZOOM_LABELS: Record<string, string> = { fit: "Fit", 1: "100%", 2: "200%" };
const STATUS_LABELS: Record<UatStepStatus, string> = {
  passed: "Passed",
  failed: "Failed",
  blocked: "Blocked",
  skipped: "Skipped",
};
/** Fit never enlarges past 2×, so small captures stay readable without going soft. */
const FIT_MAX = 2;
const STAGE_PADDING = 40;

/** Full-window screenshot viewer with zoom and step-to-step navigation. */
export function UatShotViewer({
  shots,
  position,
  total,
  onMove,
  onClose,
}: {
  shots: Shot[];
  position: number;
  total: number;
  onMove: (position: number) => void;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState<Zoom>("fit");
  const [natural, setNatural] = useState<{ w: number; h: number } | null>(null);
  const [fitScale, setFitScale] = useState(1);
  const index = shots.findIndex((shot) => shot.position === position);
  const shot = shots[index];

  // No close() on cleanup: it fires the close event, which calls onClose and
  // would unmount the viewer at once under Strict Mode's double effect run.
  // Unmounting removes the dialog from the top layer anyway.
  useEffect(() => {
    const node = dialog.current;
    if (node && !node.open) node.showModal();
  }, []);

  const measure = useCallback(() => {
    if (!natural || !body.current) return;
    const width = body.current.clientWidth - STAGE_PADDING;
    const height = body.current.clientHeight - STAGE_PADDING;
    setFitScale(Math.max(0.1, Math.min(width / natural.w, height / natural.h, FIT_MAX)));
  }, [natural]);

  useLayoutEffect(measure, [measure]);
  useEffect(() => {
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [measure]);

  const go = (step: number) => {
    const next = shots[index + step];
    if (next) {
      setNatural(null);
      onMove(next.position);
    }
  };

  const onKeyDown = (event: React.KeyboardEvent) => {
    const at = ZOOMS.indexOf(zoom);
    if (event.key === "ArrowLeft") go(-1);
    else if (event.key === "ArrowRight") go(1);
    else if ((event.key === "+" || event.key === "=") && at < ZOOMS.length - 1)
      setZoom(ZOOMS[at + 1]);
    else if (event.key === "-" && at > 0) setZoom(ZOOMS[at - 1]);
    else return;
    event.preventDefault();
  };

  if (!shot) return null;
  const scale = zoom === "fit" ? fitScale : zoom;

  return (
    <dialog
      ref={dialog}
      className="uat-viewer"
      aria-labelledby="uat-viewer-title"
      onClose={onClose}
      onKeyDown={onKeyDown}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="uat-viewer-head">
        <div className="min-w-0">
          <p className="uat-eyebrow">
            Step {shot.position} of {total} · {STATUS_LABELS[shot.status]}
          </p>
          <h2 id="uat-viewer-title">{shot.action}</h2>
        </div>
        <div className="uat-viewer-tools">
          <div className="uat-seg" role="group" aria-label="Zoom">
            {ZOOMS.map((value) => (
              <button
                type="button"
                key={String(value)}
                aria-pressed={zoom === value}
                onClick={() => setZoom(value)}
              >
                {ZOOM_LABELS[String(value)]}
              </button>
            ))}
          </div>
          <button
            type="button"
            className="uat-icon-button"
            aria-label="Previous screenshot"
            disabled={index <= 0}
            onClick={() => go(-1)}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="m15 6-6 6 6 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
          </button>
          <button
            type="button"
            className="uat-icon-button"
            aria-label="Next screenshot"
            disabled={index >= shots.length - 1}
            onClick={() => go(1)}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="m9 6 6 6-6 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
          </button>
          <a
            className="btn-base btn-ghost btn-small uat-viewer-original"
            href={shot.src}
            target="_blank"
            rel="noreferrer noopener"
          >
            Open original
          </a>
          <button
            type="button"
            className="uat-icon-button"
            aria-label="Close screenshot"
            onClick={onClose}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path
                d="m6 6 12 12M18 6 6 18"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
              />
            </svg>
          </button>
        </div>
      </div>
      <div className="uat-viewer-body" ref={body}>
        <div className="uat-viewer-stage">
          <div
            className="uat-viewer-shot"
            style={natural ? { width: Math.round(natural.w * scale) } : undefined}
          >
            <img
              key={shot.src}
              src={shot.src}
              alt={`Screenshot of step ${shot.position}: ${shot.action}`}
              onLoad={(event) =>
                setNatural({
                  w: event.currentTarget.naturalWidth,
                  h: event.currentTarget.naturalHeight,
                })
              }
            />
            <ShotOutline box={shot.box} tone={shot.status} />
          </div>
        </div>
      </div>
      <div className="uat-viewer-foot">
        <span className="uat-viewer-info">
          {shot.url ?? "Screenshot"}
          {natural && ` · ${natural.w} × ${natural.h} · showing at ${Math.round(scale * 100)}%`}
        </span>
        <span className="uat-viewer-keys">
          <kbd>+</kbd> <kbd>−</kbd> zoom · <kbd>←</kbd> <kbd>→</kbd> steps · <kbd>Esc</kbd> close
        </span>
      </div>
    </dialog>
  );
}
