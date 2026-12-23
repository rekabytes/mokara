"use client";
import { useEffect } from "react";
/** Escape closes the side panel from anywhere on the page, unless something is
 * open above it or someone is typing. A document listener is outside React. */
export function usePanelEscape(onClose: () => void) {
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      if (
        document.querySelector("[data-focus-scope]:not([data-side-panel]), [data-dropdown-menu]") ||
        document.activeElement instanceof HTMLInputElement ||
        document.activeElement instanceof HTMLTextAreaElement
      )
        return;
      onClose();
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);
}
