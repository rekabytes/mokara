"use client";
import { useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { useDialogFocus } from "@/hooks/use-dialog-focus";
import {
  backdropVariants,
  reducedSheetVariants,
  sheetVariants,
  notifDrawerVariants,
} from "@/lib/motion";
import { cn } from "@/lib/cn";

/** One overlay shell for every UAT dialog: a centred sheet or a right drawer. */
export function UatDialog({
  title,
  description,
  footer,
  children,
  onClose,
  busy = false,
  wide = false,
  drawer = false,
  onSubmit,
}: {
  title: string;
  description?: React.ReactNode;
  footer: React.ReactNode;
  children: React.ReactNode;
  onClose: () => void;
  busy?: boolean;
  wide?: boolean;
  drawer?: boolean;
  onSubmit?: () => void;
}) {
  const focus = useDialogFocus(),
    reduced = useReducedMotion();
  const body = (
    <>
      <header className="uat-dialog-head">
        <div>
          <h2 id="uat-dialog-title">{title}</h2>
          {description && <p className="uat-muted">{description}</p>}
        </div>
        <button
          type="button"
          className="uat-icon-button"
          aria-label="Close dialog"
          disabled={busy}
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
      </header>
      <div className="uat-dialog-body">{children}</div>
      <footer className="uat-dialog-foot">{footer}</footer>
    </>
  );
  return (
    <motion.div
      className={cn("uat-overlay", drawer && "uat-overlay-drawer")}
      variants={backdropVariants}
      initial="hidden"
      animate="visible"
      exit="exit"
      onClick={(event) => {
        if (event.target === event.currentTarget && !busy) onClose();
      }}
    >
      <motion.section
        ref={focus}
        data-focus-scope=""
        role="dialog"
        aria-modal="true"
        aria-labelledby="uat-dialog-title"
        className={cn("uat-dialog", wide && "uat-dialog-wide", drawer && "uat-drawer")}
        variants={reduced ? reducedSheetVariants : drawer ? notifDrawerVariants : sheetVariants}
        tabIndex={-1}
        onKeyDown={(event) => {
          if (event.key === "Escape" && !busy) {
            event.stopPropagation();
            onClose();
          }
        }}
      >
        {onSubmit ? (
          <form
            className="uat-dialog-form"
            noValidate
            onSubmit={(event) => {
              event.preventDefault();
              onSubmit();
            }}
          >
            {body}
          </form>
        ) : (
          body
        )}
      </motion.section>
    </motion.div>
  );
}

export function CopyButton({
  value,
  primary = false,
  label = "Copy",
}: {
  value: string;
  primary?: boolean;
  label?: string;
}) {
  const [state, setState] = useState<"idle" | "done" | "failed">("idle");
  return (
    <button
      type="button"
      className={cn("btn-base btn-small", primary ? "btn-primary" : "btn-ghost")}
      onBlur={() => setState("idle")}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          setState("done");
        } catch {
          setState("failed");
        }
      }}
    >
      {state === "done" ? "Copied" : state === "failed" ? "Select and copy" : label}
    </button>
  );
}
