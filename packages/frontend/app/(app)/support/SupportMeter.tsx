import { countText, monthDay } from "@mokara/shared/format";
import { PropertyMenu } from "@/components/PropertyMenu";
import type { SupportOverview } from "@/lib/support-types";

/** "128 of 500 tickets this month". The allowance is the workspace owner's,
 * shared by all their workspaces. */
export function SupportMeter({ usage }: { usage: SupportOverview["usage"] }) {
  const { tickets, ticket_limit: limit, sites, site_limit: siteLimit } = usage;
  const now = new Date();
  const restart = monthDay(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1), "UTC");
  const total = `${limit === null ? "" : `of ${countText(limit)} `}tickets this month`;
  const width = `${limit ? Math.min(100, (tickets / limit) * 100) : 0}%`;
  return (
    <PropertyMenu
      look="meter"
      label="Usage"
      kind="form"
      size="wide"
      value={
        <>
          <span>
            <b>{countText(tickets)}</b> {total}
          </span>
          {limit !== null && (
            <span className="app-meter" data-full={tickets > limit * 0.95 || undefined}>
              <i style={{ width }} />
            </span>
          )}
        </>
      }
    >
      <div className="meter-sheet support-usage">
        <h3>
          {countText(tickets)} {total}
        </h3>
        {limit !== null && (
          <span className="app-meter" aria-hidden="true">
            <i style={{ width }} />
          </span>
        )}
        <dl>
          <dt>Websites</dt>
          <dd>{siteLimit === null ? sites : `${sites} of ${siteLimit}`}</dd>
          {limit !== null && (
            <>
              <dt>Starts again</dt>
              <dd>{restart}</dd>
            </>
          )}
        </dl>
        <p>
          Tickets and websites belong to the workspace owner’s plan and are shared by all their
          workspaces. Attachments use mDrive storage.
        </p>
      </div>
    </PropertyMenu>
  );
}
