import type { SupportSite } from "@/lib/support-types";
import { WebsiteMenu, type WebsiteActions } from "./WebsiteMenu";
import { WebsiteTile } from "./WebsiteTile";
import { bareAddress } from "./website-model";

export function WebsiteList({
  sites,
  openId,
  onOpen,
  ...actions
}: WebsiteActions & {
  sites: SupportSite[];
  openId?: string;
  onOpen: (id: string) => void;
}) {
  if (!sites.length)
    return (
      <div className="work-none">
        <h2>No websites here</h2>
        <p>Tickets you already have stay open to you.</p>
      </div>
    );
  return (
    <ul className="support-sites">
      {sites.map((site) => (
        <li
          key={site.id}
          className="support-site"
          data-open={site.id === openId || undefined}
          onClick={() => onOpen(site.id)}
        >
          <WebsiteTile site={site} />
          <span className="support-site-name">
            <button type="button" aria-current={site.id === openId || undefined}>
              {site.name}
            </button>
            <small>{site.origins.map(bareAddress).join(", ")}</small>
          </span>
          <span className="support-site-state" data-on={site.enabled || undefined}>
            <i aria-hidden="true" />
            {site.enabled
              ? "Taking tickets"
              : site.paused_by_plan
                ? "Paused by your plan"
                : "Paused"}
          </span>
          <span className="support-site-menu" onClick={(event) => event.stopPropagation()}>
            <WebsiteMenu site={site} {...actions} />
          </span>
        </li>
      ))}
    </ul>
  );
}
