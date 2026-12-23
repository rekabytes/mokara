"use client";
import type { ReactNode } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useDialogFocus } from "@/hooks/use-dialog-focus";
import { usePanelEscape } from "@/hooks/use-panel-escape";
import { cn } from "@/lib/cn";
import { DUR, noMotion, snap, taskPanelVariants } from "@/lib/motion";

/** The sliding side of a `.work-page`. Pass nothing to close it. */
export function SidePanel({ wide = false, children }: { wide?: boolean; children: ReactNode }) {
  const reduced = useReducedMotion();
  return (
    <AnimatePresence>
      {children && (
        <motion.div
          key="panel"
          className={cn("work-panel", wide && "is-wide")}
          variants={taskPanelVariants}
          initial="closed"
          animate="open"
          exit="closed"
          transition={reduced ? noMotion : snap(DUR.panel)}
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** What is in the panel. Escape closes it, and on a phone, where it covers the
 * page, it also keeps the Tab key inside. */
export function PanelContent({
  label,
  top,
  onClose,
  children,
}: {
  label: string;
  top: ReactNode;
  onClose: () => void;
  children: ReactNode;
}) {
  const focus = useDialogFocus({ mediaQuery: "(max-width: 800px)" });
  usePanelEscape(onClose);
  return (
    <aside
      ref={focus}
      data-focus-scope
      data-side-panel
      tabIndex={-1}
      aria-label={label}
      className="work-detail"
    >
      {top}
      <div className="work-detail-body work-sections">{children}</div>
    </aside>
  );
}
