"use client";
import { count } from "@mokara/shared/format";
import { useCallback, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ErrorBanner } from "@/components/ErrorBanner";
import { LineIcon } from "@/components/LineIcon";
import { PageHeader } from "@/components/PageHeader";
import { MenuItem, PropertyMenu } from "@/components/PropertyMenu";
import { api } from "@/lib/api";
import { DUR, noMotion, snap, taskPanelVariants } from "@/lib/motion";
import type { SupportSite } from "@/lib/support-types";
import { SupportEmpty } from "./SupportEmpty";
import { SupportMeter } from "./SupportMeter";
import { TicketList } from "./TicketList";
import { TicketPanel } from "./TicketPanel";
import { WebsiteDialog } from "./WebsiteDialog";
import { WebsiteList } from "./WebsiteList";
import { WebsitePanel } from "./WebsitePanel";
import { findTickets, viewOf } from "./ticket-model";
import { useSupport } from "./use-support";
import { siteDraft } from "./website-model";

const TABS = [
  { id: "inbox", label: "Inbox" },
  { id: "resolved", label: "Resolved" },
  { id: "websites", label: "Websites" },
] as const;
type Tab = (typeof TABS)[number]["id"];

export function SupportWorkspace({ teamId }: { teamId: string }) {
  const support = useSupport(teamId),
    { overview, members, tickets } = support;
  const reduced = useReducedMotion();
  const [tab, setTab] = useState<Tab>("inbox");
  const [search, setSearch] = useState("");
  const [siteFilter, setSiteFilter] = useState<string | null>(null);
  const [ticketId, setTicketId] = useState<string | null>(null);
  const [siteId, setSiteId] = useState<string | null>(null);
  const [editing, setEditing] = useState<SupportSite | "new" | null>(null);
  const switching = useRef(false);

  const sites = overview?.sites ?? [];
  const owner = overview?.owner ?? false;
  const limit = overview?.usage.site_limit ?? null;
  const free = limit === 0;
  const full = overview !== null && limit !== null && overview.usage.sites >= limit;
  const canAdd = owner && !free && Boolean(overview?.configured) && !full;
  const view = tab === "resolved" ? "resolved" : "open";
  const inView = tickets.rows.filter((ticket) => viewOf(ticket) === view);
  const filter = sites.some((site) => site.id === siteFilter) ? siteFilter : null;
  const shown = findTickets(inView, search, filter);
  const openCount = tickets.rows.filter((ticket) => viewOf(ticket) === "open").length;
  // Nothing here yet, so there are no tabs worth showing a list under.
  const blank = overview !== null && !sites.length && !tickets.rows.length;
  const ticket = tab === "websites" ? undefined : tickets.rows.find((row) => row.id === ticketId);
  const site = tab === "websites" ? sites.find((row) => row.id === siteId) : undefined;
  const ownerName = members.find((member) => member.role === "owner");

  const close = useCallback(() => {
    setTicketId(null);
    setSiteId(null);
  }, []);
  const show = (next: Tab) => {
    close();
    setTab(next);
  };
  const openSite = (id: string) => {
    setTab("websites");
    setSiteId(id);
  };
  const toggleSite = async (target: SupportSite) => {
    if (switching.current) return;
    switching.current = true;
    support.clearError();
    const saved = await support.run(() =>
      api.saveSupportSite(teamId, siteDraft(target, { enabled: !target.enabled }), target.id)
    );
    switching.current = false;
    if (saved) support.refresh();
  };
  const siteActions = { owner, onEdit: setEditing, onToggle: toggleSite };

  return (
    <div className="work-page">
      <section className="work-list" aria-label="Support">
        <div className="work-head support-head">
          <PageHeader
            note={
              openCount ? `${openCount}${tickets.cursors.open.next ? "+" : ""} open` : undefined
            }
            actions={
              owner &&
              !free &&
              !blank && (
                <button
                  type="button"
                  className="app-button is-quiet"
                  aria-label="Add website"
                  disabled={!canAdd}
                  title={full ? `Your plan has room for ${limit}` : undefined}
                  onClick={() => setEditing("new")}
                >
                  <LineIcon name="plus" weight={2.4} />
                  <span>Add website</span>
                </button>
              )
            }
          >
            Support
          </PageHeader>
          <div className="work-tools">
            <div className="work-tabs" role="group" aria-label="Show">
              {TABS.map(({ id, label }) => (
                <button key={id} type="button" aria-pressed={tab === id} onClick={() => show(id)}>
                  {label}
                  {tab === id && (
                    <motion.span
                      layoutId="support-tab-line"
                      className="work-tab-line"
                      transition={snap(DUR.base)}
                    />
                  )}
                </button>
              ))}
            </div>
            {tab !== "websites" && tickets.rows.length > 0 && (
              <>
                <label className="work-find">
                  <LineIcon name="search" weight={2} />
                  <input
                    type="search"
                    aria-label="Search tickets"
                    placeholder="Search"
                    value={search}
                    onChange={(event) => {
                      close();
                      setSearch(event.target.value);
                    }}
                  />
                </label>
                {sites.length > 1 && (
                  <span className="support-filter">
                    <PropertyMenu
                      look="sort"
                      label="Website"
                      value={
                        <>
                          <b>{sites.find((row) => row.id === filter)?.name ?? "All websites"}</b>
                          <LineIcon name="chevron" size={14} weight={2.2} />
                        </>
                      }
                    >
                      <MenuItem selected={!filter} onClick={() => setSiteFilter(null)}>
                        All websites
                      </MenuItem>
                      {sites.map((row) => (
                        <MenuItem
                          key={row.id}
                          selected={row.id === filter}
                          onClick={() => setSiteFilter(row.id)}
                        >
                          {row.name}
                        </MenuItem>
                      ))}
                    </PropertyMenu>
                  </span>
                )}
              </>
            )}
          </div>
          {overview && <ErrorBanner className="mt-3" message={support.error?.message} />}
        </div>

        <div className="work-scroll">
          {!overview ? (
            support.failed ? (
              <div className="work-none">
                <h2>Your tickets didn’t load</h2>
                <p>{support.error?.message}</p>
                <button type="button" className="app-button is-quiet" onClick={support.refresh}>
                  Try again
                </button>
              </div>
            ) : (
              <p className="work-none work-wait" role="status">
                Loading tickets…
              </p>
            )
          ) : (
            <>
              {!overview.configured && (
                <p className="work-tip">
                  Support email isn’t set up on this server, so new websites, tickets and replies
                  are off. Whoever runs the server can turn them on.
                </p>
              )}
              {blank ? (
                <SupportEmpty
                  owner={owner}
                  free={free}
                  ownerName={ownerName?.display_name || ownerName?.username}
                  canAdd={canAdd}
                  full={full}
                  onAdd={() => setEditing("new")}
                />
              ) : tab === "websites" ? (
                <WebsiteList sites={sites} openId={site?.id} onOpen={setSiteId} {...siteActions} />
              ) : (
                <TicketList
                  view={view}
                  tickets={shown}
                  loaded={inView.length}
                  filtered={Boolean(search.trim() || filter)}
                  first={tickets.rows.length === 0 ? sites[0] : undefined}
                  members={members}
                  openId={ticket?.id}
                  now={support.readAt}
                  more={Boolean(tickets.cursors[view].next)}
                  loading={support.loadingOlder}
                  onOlder={() => void support.loadOlder(view)}
                  onOpen={setTicketId}
                  onSite={openSite}
                />
              )}
            </>
          )}
        </div>

        {overview && !blank && (
          <footer className="work-foot support-foot">
            <span>
              {tab === "websites" &&
                (limit === null
                  ? count(overview.usage.sites, "website")
                  : `${overview.usage.sites} of ${limit} websites`)}
            </span>
            <SupportMeter usage={overview.usage} />
          </footer>
        )}
      </section>

      <AnimatePresence>
        {(ticket || site) && (
          <motion.div
            key="support-panel"
            className="work-panel"
            variants={taskPanelVariants}
            initial="closed"
            animate="open"
            exit="closed"
            transition={reduced ? noMotion : snap(DUR.panel)}
          >
            {ticket ? (
              <TicketPanel
                key={ticket.id}
                teamId={teamId}
                ticket={ticket}
                siteName={sites.find((row) => row.id === ticket.site_id)?.name ?? "Website"}
                members={members}
                onUpdate={(change) => support.update(ticket.id, change)}
                onRefresh={support.refresh}
                onClose={close}
              />
            ) : (
              site && <WebsitePanel key={site.id} site={site} onClose={close} {...siteActions} />
            )}
          </motion.div>
        )}
      </AnimatePresence>
      <AnimatePresence>
        {editing && (
          <WebsiteDialog
            key="website"
            teamId={teamId}
            site={editing === "new" ? null : editing}
            onSaved={(id) => {
              setEditing(null);
              support.refresh();
              openSite(id);
            }}
            onClose={() => setEditing(null)}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
