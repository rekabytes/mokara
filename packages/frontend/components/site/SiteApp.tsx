import { Fragment, type ReactNode } from "react";
import { SiteIcon } from "./SiteIcons";
import { SiteMark } from "./SiteMark";
import { swatch } from "./SiteMarks";
import "./app-preview.css";

const PAGES = [
  ["tasks", "tasks", "Tasks"],
  ["drive", "folder", "mDrive"],
  ["support", "support", "Support"],
  ["analytics", "analytics", "Analytics"],
  ["uat", "uat", "UAT"],
  ["team", "team", "Team"],
] as const;
export type SiteAppPage = (typeof PAGES)[number][0];

export const PROJECTS = {
  website: ["#6366f1", "Website Redesign"],
  mobile: ["#0ea5e9", "Mobile App"],
  brand: ["#f59e0b", "Brand Refresh"],
  onboarding: ["#db2777", "Onboarding"],
} as const;
export type SiteProject = keyof typeof PROJECTS;

const TINTS: Record<string, string> = {
  M: " is-mint",
  J: " is-peach",
  D: " is-peach",
  S: " is-sky",
};

export function Avatar({ name, look }: { name: string; look?: "gray" | "white is-large" }) {
  return (
    <i className={`demo-avatar${look ? ` is-${look}` : (TINTS[name[0]] ?? "")}`} aria-hidden="true">
      {name[0]}
    </i>
  );
}

export function Project({ id }: { id: SiteProject }) {
  const [color, name] = PROJECTS[id];
  return (
    <>
      <i className="demo-dot" style={swatch(color)} />
      {name}
    </>
  );
}

export function Meter({ percent }: { percent: number }) {
  return (
    <i className="demo-meter">
      <i style={{ width: `${percent}%` }} />
    </i>
  );
}

export function Segments({ states }: { states: readonly string[] }) {
  return (
    <span className="demo-segments">
      {states.map((state, index) => (
        <i key={index} className={state ? `is-${state}` : undefined} />
      ))}
    </span>
  );
}

export function Group({
  title,
  note,
  children,
}: {
  title: string;
  note: ReactNode;
  children: ReactNode;
}) {
  return (
    <>
      <div className="demo-group">
        <SiteIcon name="down" size={14} weight={2.2} />
        {title} <span>{note}</span>
      </div>
      {children}
    </>
  );
}

export function Checklist({ items }: { items: readonly (readonly [string, boolean])[] }) {
  return (
    <ul className="demo-checks">
      {items.map(([title, done]) => (
        <li key={title} className={done ? "is-x" : undefined}>
          <i>{done && <SiteIcon name="tick" size={12} weight={3.2} />}</i>
          {title}
        </li>
      ))}
    </ul>
  );
}

export function Message({
  name,
  time,
  look,
  children,
}: {
  name: string;
  time: string;
  look?: "gray";
  children: ReactNode;
}) {
  return (
    <div className="demo-message">
      <Avatar name={name} look={look} />
      <div>
        <b>{name}</b>
        <small>{time}</small>
        {children}
      </div>
    </div>
  );
}

/** Title row, tabs, scrolling body and footer of one page in the example app. */
export function SiteAppList({
  title,
  count,
  tile,
  ornament,
  action,
  tabs,
  children,
  focused,
  foot,
}: {
  title: string;
  count?: string;
  tile?: string;
  /** Drawn between the title and the bell. */
  ornament?: ReactNode;
  action?: ReactNode;
  tabs: ReactNode;
  children: ReactNode;
  focused?: boolean;
  foot?: ReactNode;
}) {
  return (
    <div className="demo-list">
      <div className="demo-head">
        {tile && <span className="demo-tile">{tile}</span>}
        <div className="demo-title">
          {title}
          {count && <span>{count}</span>}
        </div>
        {ornament}
        <SiteIcon name="bell" />
        {action}
      </div>
      {tabs}
      <div className={`demo-body${focused ? " is-focus" : ""}`}>{children}</div>
      {foot && <div className="demo-foot">{foot}</div>}
    </div>
  );
}

export function AppButton({
  icon = "plus",
  quiet,
  children,
}: {
  icon?: "plus" | "upload";
  quiet?: boolean;
  children: ReactNode;
}) {
  return (
    <span className={`demo-button${quiet ? " is-quiet" : ""}`}>
      <SiteIcon name={icon} size={16} weight={2.2} />
      {children}
    </span>
  );
}

/** Example workspace frame for Home and Product. With `onPage`, the menu works. */
export function SiteApp({
  page,
  onPage,
  open,
  children,
}: {
  page: SiteAppPage;
  onPage?: (page: SiteAppPage) => void;
  /** An item is open beside the list, so rows keep only their main columns. */
  open?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="demo-app">
      <SiteMark />
      <div className="demo-nav">
        <span className="site-brand demo-brand">
          <SiteMark />
          mokara
        </span>
        <div className="demo-workspace">
          <i>A</i>
          <span>
            Atlas Studio<small>5 members</small>
          </span>
          <SiteIcon name="down" size={14} weight={2.2} />
        </div>
        <ul>
          {PAGES.map(([id, icon, label]) => (
            <Fragment key={id}>
              {id === "team" && <li className="demo-rule" aria-hidden="true" />}
              <li>
                {onPage ? (
                  <button type="button" aria-pressed={id === page} onClick={() => onPage(id)}>
                    <SiteIcon name={icon} />
                    {label}
                  </button>
                ) : (
                  <span className={id === page ? "is-on" : undefined}>
                    <SiteIcon name={icon} />
                    {label}
                  </span>
                )}
              </li>
            </Fragment>
          ))}
        </ul>
        <div className="demo-account">
          <Avatar name="Mira Tan" look="white is-large" />
          <span>
            Mira Tan<small>@miratan</small>
          </span>
        </div>
      </div>
      <div className={`demo-sheet${open ? " is-open" : ""}`}>{children}</div>
    </div>
  );
}
