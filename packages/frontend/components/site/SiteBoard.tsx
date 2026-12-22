import type { CSSProperties, ReactNode } from "react";
import { SiteIcon } from "./SiteIcons";

export type SiteStatus = "todo" | "going" | "done";
export type SitePriority = "high" | "medium" | "low";

export const swatch = (color: string) => ({ "--c": color }) as CSSProperties;

const NAV = [
  ["tasks", "Tasks"],
  ["folder", "mDrive"],
  ["analytics", "Analytics"],
  ["uat", "UAT"],
  ["team", "Team"],
] as const;

export function Status({ value }: { value: SiteStatus }) {
  if (value === "done")
    return (
      <span className="site-st site-ok">
        <SiteIcon name="tick" size={9} weight={4} />
      </span>
    );
  return <span className={`site-st${value === "going" ? " site-go" : ""}`} />;
}

export function Bars({ priority }: { priority: SitePriority }) {
  return (
    <span className={`site-bars site-${priority[0]}`}>
      <i />
      <i />
      <i />
    </span>
  );
}

/** Example workspace frame used by the Home and Product demos. */
export function SiteBoard({
  className,
  tabs,
  focused,
  children,
  aside,
}: {
  className?: string;
  tabs: ReactNode;
  focused?: boolean;
  children: ReactNode;
  aside?: ReactNode;
}) {
  return (
    <div className={`site-app${className ? ` ${className}` : ""}`}>
      <div className="site-app-nav">
        <b>
          <i>A</i>Atlas Studio
        </b>
        <ul>
          {NAV.map(([icon, label]) => (
            <li key={label} className={label === "Tasks" ? "site-on" : undefined}>
              <SiteIcon name={icon} />
              {label}
            </li>
          ))}
        </ul>
      </div>
      <div className="site-board">
        <div className="site-crumb">Tasks</div>
        {tabs}
        <div className={`site-rows${focused ? " site-focus" : ""}`}>{children}</div>
      </div>
      {aside}
    </div>
  );
}
