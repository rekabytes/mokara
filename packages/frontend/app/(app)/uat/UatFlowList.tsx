"use client";
import { useState } from "react";
import type { UatFlowSummary, UatWebsite } from "@/lib/uat";
import {
  ENVIRONMENT_LABELS,
  FILTERS,
  flowState,
  host,
  matchesFilter,
  matchesQuery,
  runLabel,
  websiteInitial,
  type UatFilter,
} from "./uat-model";
import { PlusIcon, StatusPill } from "./UatBits";

export function UatFlowList({
  websites,
  flows,
  selectedId,
  query,
  filter,
  onQuery,
  onFilter,
  onSelect,
  onAddFlow,
  onEditWebsite,
}: {
  websites: UatWebsite[];
  flows: UatFlowSummary[];
  selectedId: string | null;
  query: string;
  filter: UatFilter;
  onQuery: (value: string) => void;
  onFilter: (value: UatFilter) => void;
  onSelect: (id: string) => void;
  onAddFlow: (websiteId: string) => void;
  onEditWebsite: (website: UatWebsite) => void;
}) {
  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(new Set());
  const searching = query.trim() !== "" || filter !== "all";
  const groups = websites.map((website) => ({
    website,
    all: flows.filter((flow) => flow.website_id === website.id),
    shown: flows.filter(
      (flow) =>
        flow.website_id === website.id &&
        matchesFilter(flow, filter) &&
        matchesQuery(flow, website, query)
    ),
  }));
  const shownCount = groups.reduce((sum, group) => sum + group.shown.length, 0);
  const failing = flows.filter((flow) => flowState(flow) === "failing").length;

  return (
    <section className="card uat-list-card">
      <div className="uat-list-inner">
        <div className="uat-list-head">
          <input
            className="field"
            value={query}
            onChange={(event) => onQuery(event.target.value)}
            placeholder="Search flows, IDs or URLs"
            aria-label="Search flows"
          />
          <div className="uat-seg" role="group" aria-label="Filter flows">
            {FILTERS.map((item) => (
              <button
                type="button"
                key={item.id}
                aria-pressed={filter === item.id}
                onClick={() => onFilter(item.id)}
              >
                {item.label}
              </button>
            ))}
          </div>
          <p className="uat-muted">
            {searching
              ? `${shownCount} of ${flows.length} flows`
              : `${flows.length} ${flows.length === 1 ? "flow" : "flows"} on ${websites.length} ${websites.length === 1 ? "website" : "websites"}${failing ? ` · ${failing} failing` : ""}`}
          </p>
        </div>
        <div className="uat-list-body">
          {groups.map(({ website, all, shown }) => {
            if (searching && shown.length === 0) return null;
            const open = searching || !collapsed.has(website.id);
            return (
              <div key={website.id}>
                <div className="uat-group-head">
                  <button
                    type="button"
                    className="uat-group-toggle"
                    aria-expanded={open}
                    onClick={() =>
                      setCollapsed((old) => {
                        const next = new Set(old);
                        if (next.has(website.id)) next.delete(website.id);
                        else next.add(website.id);
                        return next;
                      })
                    }
                  >
                    <svg
                      className="uat-chevron"
                      data-open={open}
                      width="14"
                      height="14"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      aria-hidden="true"
                    >
                      <path d="m6 9 6 6 6-6" />
                    </svg>
                    <span className="uat-site-mark" aria-hidden="true">
                      {websiteInitial(website)}
                    </span>
                    <span className="uat-group-name">
                      <b>{website.name}</b>
                      <span>
                        {host(website.base_url)} · {ENVIRONMENT_LABELS[website.environment]}
                      </span>
                    </span>
                  </button>
                  <span className="uat-group-count">{all.length}</span>
                  <button
                    type="button"
                    className="uat-icon-button uat-icon-button-sm"
                    aria-label={`Edit ${website.name}`}
                    onClick={() => onEditWebsite(website)}
                  >
                    <svg
                      width="13"
                      height="13"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M4 20h4L19 9l-4-4L4 16v4Z" />
                    </svg>
                  </button>
                  <button
                    type="button"
                    className="uat-icon-button uat-icon-button-sm"
                    aria-label={`Add a flow to ${website.name}`}
                    onClick={() => onAddFlow(website.id)}
                  >
                    <PlusIcon />
                  </button>
                </div>
                {open &&
                  (shown.length === 0 ? (
                    <div className="uat-empty-row uat-muted">
                      No flows yet.{" "}
                      <button type="button" onClick={() => onAddFlow(website.id)}>
                        Add the first one
                      </button>
                    </div>
                  ) : (
                    shown.map((flow) => (
                      <FlowRow
                        key={flow.id}
                        flow={flow}
                        selected={flow.id === selectedId}
                        onSelect={() => onSelect(flow.id)}
                      />
                    ))
                  ))}
              </div>
            );
          })}
          {searching && shownCount === 0 && (
            <p className="uat-muted uat-no-results">No flows match this search.</p>
          )}
        </div>
      </div>
    </section>
  );
}

function FlowRow({
  flow,
  selected,
  onSelect,
}: {
  flow: UatFlowSummary;
  selected: boolean;
  onSelect: () => void;
}) {
  const run = flow.latest_run;
  return (
    <button type="button" className="uat-flow" data-selected={selected} onClick={onSelect}>
      <span className="uat-flow-top">
        <span className="uat-muted uat-mono">{flow.key}</span>
        <StatusPill status={run?.status ?? null} label={run ? runLabel(run) : "Not run"} />
      </span>
      <span className="uat-flow-name">{flow.name}</span>
      <span className="uat-flow-url">{flow.start_url}</span>
    </button>
  );
}
