"use client";

import { usePathname } from "next/navigation";
import { useSyncExternalStore, type ReactNode } from "react";

function subscribe(update: () => void) {
  window.addEventListener("scroll", update, { passive: true });
  window.addEventListener("resize", update);
  return () => {
    window.removeEventListener("scroll", update);
    window.removeEventListener("resize", update);
  };
}

function headerState() {
  const hero = document.querySelector("[data-site-hero]");
  if (!hero || hero.getBoundingClientRect().bottom < 76) return "solid";
  return window.scrollY > 8 ? "moved" : "top";
}

/** Clear over the page's indigo hero, indigo while it scrolls, white past it. */
export function SiteHeaderFrame({ children }: { children: ReactNode }) {
  // The header stays mounted between pages; a new path re-reads the new hero.
  usePathname();
  const state = useSyncExternalStore(subscribe, headerState, () => "top");
  return (
    <header
      className={`site-head${state === "solid" ? " site-solid" : " site-on-indigo"}${state === "moved" ? " site-moved" : ""}`}
    >
      {children}
    </header>
  );
}
