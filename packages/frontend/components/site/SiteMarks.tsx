import type { Priority } from "@mokara/shared/options";
import type { CSSProperties } from "react";

export type SiteStatus = "todo" | "going" | "done" | "failed";
export type SitePriority = Priority;

const STATE = { todo: "", going: " is-go", done: " is-ok", failed: " is-no" };

export const swatch = (color: string) => ({ "--c": color }) as CSSProperties;

/** The app's status circle. Public pages cannot load the signed-in app's styles. */
export function Status({ value }: { value: SiteStatus }) {
  return (
    <span className={`site-st${STATE[value]}`} aria-hidden="true">
      <svg viewBox="0 0 20 20">
        <circle className="full" cx="10" cy="10" r="10" />
        <circle className="ring" cx="10" cy="10" r="8.2" />
        <path className="pie" d="M10 5a5 5 0 0 1 0 10z" />
        <path
          className="tk"
          d={value === "failed" ? "m7 7 6 6m0-6-6 6" : "m6.2 10.3 2.6 2.6 5-5.4"}
        />
      </svg>
    </span>
  );
}

export function Bars({ priority }: { priority: SitePriority }) {
  return (
    <span className={`site-bars is-${priority[0]}`} aria-hidden="true">
      <i />
      <i />
      <i />
    </span>
  );
}
