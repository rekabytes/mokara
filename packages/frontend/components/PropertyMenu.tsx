"use client";

import { LineIcon } from "@/components/LineIcon";
import { cn } from "@/lib/cn";
import { popoverVariants } from "@/lib/motion";
import { AnimatePresence, motion } from "framer-motion";
import {
  createContext,
  useCallback,
  useContext,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
// The one menu of the signed-in pages: task properties, sorting, filters and
// every "…" button.
//
// `PropertyMenu` measures its trigger and portals the menu to document.body:
//   - `AnimatePresence` wraps the menu INSIDE the portal, because it owns
//     unmount timing and re-renders the removed child with its last props;
//   - the measured position is NEVER cleared on close, or the exit animation
//     collapses to the viewport origin;
//   - a transparent shield sits under the menu, so a click elsewhere closes it
//     without also pressing whatever is behind.
// Under 800px work.css turns the same menu into a bottom sheet.

/** `chip` in the new-task form, `row` in the task panel, `icon` for "…",
 * `meter` for mDrive's storage line. */
export type PropertyLook = "chip" | "row" | "sort" | "pick" | "icon" | "meter";

const CloseMenu = createContext<() => void>(() => {});
const GAP = 6;
const EDGE = 8;

export function PropertyMenu({
  look,
  label,
  value,
  empty = false,
  kind = "list",
  size = "regular",
  tour,
  onOpen,
  children,
}: {
  look: PropertyLook;
  /** Read out before the value; the whole name for an `icon` trigger. */
  label: string;
  value: ReactNode;
  /** Nothing is set yet, so the value is a prompt. */
  empty?: boolean;
  /** `list` is a single choice, `form` holds several controls, `days` moves by
   * week on the up and down keys. */
  kind?: "list" | "form" | "days";
  size?: "narrow" | "regular" | "wide";
  tour?: string;
  onOpen?: () => void;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [place, setPlace] = useState({ top: 0, left: 0 });
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const measure = useCallback(() => {
    const trigger = triggerRef.current;
    const menu = menuRef.current;
    if (!trigger || !menu) return;
    const at = trigger.getBoundingClientRect();
    const { offsetWidth: width, offsetHeight: height } = menu;
    const wanted =
      look === "sort" || look === "icon" || look === "meter" ? at.right - width : at.left;
    const left = Math.max(EDGE, Math.min(wanted, window.innerWidth - width - EDGE));
    const below = at.bottom + GAP;
    const above = at.top - GAP - height;
    const last = window.innerHeight - EDGE - height;
    const top = below <= last ? below : above >= EDGE ? above : Math.max(EDGE, last);
    setPlace((previous) =>
      previous.top === top && previous.left === left ? previous : { top, left }
    );
  }, [look]);

  // DOM measurement: the menu's own size decides whether it opens up or down,
  // and its content can change size while it is open (a longer month, a KPI
  // weight). No dependency list on purpose; `measure` only sets on a change.
  useLayoutEffect(() => {
    if (open) measure();
  });

  // Window listeners and first focus, both outside React.
  useLayoutEffect(() => {
    if (!open) return;
    const menu = menuRef.current;
    const chosen = menu?.querySelector<HTMLElement>(
      '[aria-selected="true"], [aria-checked="true"], [aria-pressed="true"]'
    );
    // A menu with nothing to press takes focus itself, so Escape still closes it.
    (chosen ?? menu?.querySelector<HTMLElement>("button:not(:disabled)") ?? menu)?.focus({
      preventScroll: true,
    });
    window.addEventListener("scroll", measure, true);
    window.addEventListener("resize", measure);
    return () => {
      window.removeEventListener("scroll", measure, true);
      window.removeEventListener("resize", measure);
    };
  }, [open, measure]);

  const close = useCallback(() => {
    setOpen(false);
    triggerRef.current?.focus({ preventScroll: true });
  }, []);

  function show() {
    onOpen?.();
    setOpen(true);
  }

  function onMenuKey(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      close();
      return;
    }
    // The menu is a React child of the form, so Enter in a weight field would
    // otherwise reach the form's own shortcuts.
    if (event.target instanceof HTMLInputElement) {
      event.stopPropagation();
      if (event.key === "Enter") {
        event.preventDefault();
        event.target.blur();
      }
      return;
    }
    const days = kind === "days";
    const steps: Record<string, number> = {
      ArrowDown: days ? 7 : 1,
      ArrowUp: days ? -7 : -1,
      ...(days ? { ArrowRight: 1, ArrowLeft: -1 } : {}),
      Home: -Infinity,
      End: Infinity,
    };
    const step = steps[event.key];
    if (step === undefined) return;
    event.preventDefault();
    const items = Array.from(
      event.currentTarget.querySelectorAll<HTMLButtonElement>(
        days ? "[data-day]" : "button:not(:disabled)"
      )
    );
    const current = items.findIndex((item) => item === document.activeElement);
    items[Math.max(0, Math.min(items.length - 1, current + step))]?.focus();
  }

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        data-tour={tour}
        data-empty={empty || undefined}
        aria-label={look === "icon" ? label : undefined}
        aria-haspopup={kind === "list" ? "listbox" : "dialog"}
        aria-expanded={open}
        onClick={() => (open ? setOpen(false) : show())}
        onKeyDown={(event) => {
          if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
          event.preventDefault();
          show();
        }}
        className={look === "icon" ? "app-icon-button" : `prop-${look}`}
      >
        {look !== "icon" && <span className="sr-only">{label}: </span>}
        {value}
      </button>
      {typeof document !== "undefined" &&
        createPortal(
          <>
            {/* Outside AnimatePresence: a shield that fades out would still
              swallow the next click. */}
            {open && (
              <div
                className="prop-shield"
                onClick={(event) => {
                  event.stopPropagation();
                  close();
                }}
              />
            )}
            <AnimatePresence>
              {open && (
                <motion.div
                  key="menu"
                  ref={menuRef}
                  data-dropdown-menu
                  tabIndex={-1}
                  role={kind === "list" ? "listbox" : "dialog"}
                  aria-label={label}
                  onKeyDown={onMenuKey}
                  // Portalled events still bubble through React to the row or
                  // form that owns this menu.
                  onClick={(event) => event.stopPropagation()}
                  variants={popoverVariants}
                  initial="hidden"
                  animate="visible"
                  exit="hidden"
                  style={place}
                  className={cn("prop-menu", `is-${size}`)}
                >
                  <CloseMenu.Provider value={close}>{children}</CloseMenu.Provider>
                </motion.div>
              )}
            </AnimatePresence>
          </>,
          document.body
        )}
    </>
  );
}

/** One choice. Picking it closes the menu and returns focus to the trigger. */
export function MenuItem({
  selected,
  icon,
  note,
  onClick,
  children,
}: {
  selected: boolean;
  icon?: ReactNode;
  note?: string;
  onClick: () => void;
  children: ReactNode;
}) {
  const close = useContext(CloseMenu);
  return (
    <button
      type="button"
      role="option"
      aria-selected={selected}
      onClick={() => {
        if (!selected) onClick();
        close();
      }}
    >
      {icon}
      <span className="prop-name">{children}</span>
      {note && <small>{note}</small>}
      {selected && (
        <span className="prop-tick">
          <LineIcon name="tick" weight={2.4} />
        </span>
      )}
    </button>
  );
}

/** A command rather than a choice: the "…" menu and the calendar's buttons. */
export function MenuAction({
  danger = false,
  pressed,
  day = false,
  className,
  label,
  onClick,
  children,
}: {
  danger?: boolean;
  pressed?: boolean;
  day?: boolean;
  className?: string;
  label?: string;
  onClick: () => void;
  children: ReactNode;
}) {
  const close = useContext(CloseMenu);
  return (
    <button
      type="button"
      data-day={day || undefined}
      aria-label={label}
      aria-pressed={pressed}
      onClick={() => {
        close();
        onClick();
      }}
      className={cn(danger && "is-danger", className)}
    >
      {children}
    </button>
  );
}
