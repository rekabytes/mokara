"use client";
import { useId, type ReactNode } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { useDialogFocus } from "@/hooks/use-dialog-focus";
import { cn } from "@/lib/cn";
import { backdropVariants, reducedSheetVariants, sheetVariants } from "@/lib/motion";

/** A form over the page: title, one line of help, fields, footer. Mount it
 * inside AnimatePresence. Styles are `.app-dialog*` in work.css. */
export function AppDialog({
  title,
  help,
  size = "regular",
  busy = false,
  footer,
  onSubmit,
  onClose,
  children,
}: {
  title: string;
  help?: ReactNode;
  size?: "regular" | "medium" | "wide";
  /** A request is running, so the dialog stays until it answers. */
  busy?: boolean;
  footer: ReactNode;
  onSubmit?: () => void;
  onClose: () => void;
  children?: ReactNode;
}) {
  const focus = useDialogFocus(),
    reduced = useReducedMotion(),
    id = useId();
  return (
    <motion.div
      ref={focus}
      data-focus-scope
      role="dialog"
      aria-modal="true"
      aria-labelledby={id}
      tabIndex={-1}
      className="app-dialog"
      variants={backdropVariants}
      initial="hidden"
      animate="visible"
      exit="exit"
      onKeyDown={(event) => {
        if (event.key !== "Escape") return;
        event.preventDefault();
        if (!busy) onClose();
      }}
    >
      <div className="app-dialog-scrim" />
      <motion.form
        noValidate
        className={cn("app-dialog-card", `is-${size}`)}
        variants={reduced ? reducedSheetVariants : sheetVariants}
        onSubmit={(event) => {
          event.preventDefault();
          if (!busy) onSubmit?.();
        }}
      >
        <div className="app-dialog-body">
          <h2 id={id}>{title}</h2>
          {help && <p>{help}</p>}
          {children}
        </div>
        <footer>{footer}</footer>
      </motion.form>
    </motion.div>
  );
}
