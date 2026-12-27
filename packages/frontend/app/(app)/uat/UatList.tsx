"use client";
import { count, timeAgo } from "@mokara/shared/format";
import { motion } from "framer-motion";
import { LineIcon } from "@/components/LineIcon";
import { PageHeader } from "@/components/PageHeader";
import { MenuAction, PropertyMenu } from "@/components/PropertyMenu";
import { ReadFailed } from "@/components/ReadFailed";
import type { useLive } from "@/hooks/use-live";
import { DUR, snap } from "@/lib/motion";
import type { UatAgentCheck, UatFlowSummary, UatOverview, UatWebsite } from "@/lib/uat";
import { StepBars, StepMark } from "./UatBits";
import {
  ENVIRONMENT_LABELS,
  FILTERS,
  flowState,
  host,
  matchesFilter,
  matchesQuery,
  runLabel,
  stepStates,
  type UatFilter,
} from "./uat-model";

const NOTHING: Record<UatFilter, string> = {
  all: "",
  failing: "Nothing is failing right now.",
  passing: "No test has passed yet.",
  never: "Every test has been run.",
};

export function UatList({
  overview,
  filter,
  query,
  closed,
  focusId,
  onFilter,
  onQuery,
  onClosed,
  onOpen,
  onNew,
  onEditWebsite,
  onConnect,
}: {
  overview: ReturnType<typeof useLive<UatOverview>>;
  filter: UatFilter;
  query: string;
  closed: ReadonlySet<string>;
  focusId: string | null;
  onFilter: (filter: UatFilter) => void;
  onQuery: (query: string) => void;
  onClosed: (closed: ReadonlySet<string>) => void;
  onOpen: (id: string) => void;
  onNew: (websiteId: string | null) => void;
  onEditWebsite: (website: UatWebsite) => void;
  onConnect: () => void;
}) {
  const { data, error, refresh } = overview;
  const started = data !== null && data.websites.length > 0;
  const failing = data?.flows.filter((flow) => flowState(flow) === "failing").length ?? 0;
  const searching = query.trim() !== "" || filter !== "all";
  const groups = (data?.websites ?? []).flatMap((website) => {
    const tests = (data?.flows ?? []).filter(
      (flow) =>
        flow.website_id === website.id &&
        matchesFilter(flow, filter) &&
        matchesQuery(flow, website, query)
    );
    return searching && tests.length === 0 ? [] : [{ website, tests }];
  });

  function toggle(id: string) {
    const next = new Set(closed);
    if (!next.delete(id)) next.add(id);
    onClosed(next);
  }

  return (
    <section className="work-list" aria-label="UAT">
      <div className="work-head">
        <PageHeader
          actions={
            data && (
              <button
                type="button"
                className="app-button"
                aria-label="New test"
                onClick={() => onNew(null)}
              >
                <LineIcon name="plus" weight={2.4} />
                <span>New test</span>
              </button>
            )
          }
        >
          UAT
        </PageHeader>
        {started && (
          <div className="work-tools">
            <div className="work-tabs" role="group" aria-label="Show">
              {FILTERS.map(({ id, label }) => (
                <button
                  key={id}
                  type="button"
                  aria-pressed={filter === id}
                  onClick={() => onFilter(id)}
                >
                  {label}
                  {id === "failing" && failing > 0 && <b className="uat-count">{failing}</b>}
                  {filter === id && (
                    <motion.span
                      layoutId="uat-tab-line"
                      className="work-tab-line"
                      transition={snap(DUR.base)}
                    />
                  )}
                </button>
              ))}
            </div>
            <label className="work-find">
              <LineIcon name="search" weight={2} />
              <input
                type="search"
                aria-label="Search tests"
                placeholder="Search tests"
                value={query}
                onChange={(event) => onQuery(event.target.value)}
              />
            </label>
          </div>
        )}
      </div>
      <div className="work-scroll">
        {error && <ReadFailed message={error.message} onRetry={refresh} />}
        {!data ? (
          !error && (
            <p className="work-none work-wait" role="status">
              Loading your tests…
            </p>
          )
        ) : !started ? (
          <div className="work-none">
            <h2>Test your website with your agent</h2>
            <p>
              Write the steps the way you would tell a teammate. Your agent clicks through them in
              its own browser, and the results and screenshots show up here.
            </p>
            <button type="button" className="app-button" onClick={() => onNew(null)}>
              <LineIcon name="plus" weight={2.4} />
              New test
            </button>
            <button type="button" className="app-button is-quiet" onClick={onConnect}>
              Connect an agent
            </button>
          </div>
        ) : groups.length === 0 ? (
          <div className="work-none">
            <h2>No tests found</h2>
            <p>{query.trim() ? "Try another name, ID or address." : NOTHING[filter]}</p>
          </div>
        ) : (
          groups.map(({ website, tests }) => {
            const open = searching || !closed.has(website.id);
            return (
              <section key={website.id} aria-label={website.name}>
                <div className="uat-site">
                  <button
                    type="button"
                    className="work-group"
                    aria-expanded={open}
                    onClick={() => toggle(website.id)}
                  >
                    <LineIcon name="chevron" size={14} weight={2.2} />
                    <b>{website.name}</b>
                    <span>{host(website.base_url)}</span>
                  </button>
                  <span className="uat-environment">{ENVIRONMENT_LABELS[website.environment]}</span>
                  <PropertyMenu
                    look="icon"
                    label={`Actions for ${website.name}`}
                    value={<LineIcon name="dots" size={18} weight={2.6} />}
                  >
                    <MenuAction onClick={() => onNew(website.id)}>
                      <LineIcon name="plus" />
                      Add a test
                    </MenuAction>
                    <MenuAction onClick={() => onEditWebsite(website)}>
                      <LineIcon name="pencil" />
                      Edit website
                    </MenuAction>
                    <MenuAction
                      onClick={() => window.open(website.base_url, "_blank", "noopener,noreferrer")}
                    >
                      <LineIcon name="external" />
                      Open the website
                    </MenuAction>
                  </PropertyMenu>
                </div>
                {open &&
                  (tests.length === 0 ? (
                    <p className="uat-none">
                      No tests yet.{" "}
                      <button type="button" onClick={() => onNew(website.id)}>
                        Add the first one
                      </button>
                    </p>
                  ) : (
                    tests.map((flow) => (
                      <TestRow
                        key={flow.id}
                        flow={flow}
                        focused={flow.id === focusId}
                        onOpen={() => onOpen(flow.id)}
                      />
                    ))
                  ))}
              </section>
            );
          })
        )}
      </div>
      {started && data && (
        <footer className="work-foot">
          <span>
            {count(data.flows.length, "test")} on {count(data.websites.length, "website")}
          </span>
          <Agents checks={data.agent_checks} onConnect={onConnect} />
        </footer>
      )}
    </section>
  );
}

function TestRow({
  flow,
  focused,
  onOpen,
}: {
  flow: UatFlowSummary;
  focused: boolean;
  onOpen: () => void;
}) {
  const run = flow.latest_run;
  const state = run?.status ?? "untried";
  return (
    <button type="button" className="uat-row" autoFocus={focused} onClick={onOpen}>
      <StepMark state={state} />
      <span className="uat-name">
        <b>{flow.name}</b>
        <small>
          {flow.key}, {count(flow.step_count, "step")}
        </small>
      </span>
      <StepBars states={stepStates(flow)} />
      <span className="uat-result" data-state={state}>
        {runLabel(run)}
      </span>
      <time>{run && timeAgo(run.started_at)}</time>
    </button>
  );
}

function Agents({ checks, onConnect }: { checks: UatAgentCheck[]; onConnect: () => void }) {
  if (checks.length === 0)
    return (
      <button type="button" className="uat-link" onClick={onConnect}>
        Connect an agent
      </button>
    );
  const ready = checks.filter((check) => check.ready).length;
  return (
    <PropertyMenu
      look="meter"
      kind="form"
      size="wide"
      label="Agents"
      value={
        <>
          <i className="uat-dot" data-ready={ready > 0 || undefined} />
          {ready > 0 ? `${count(ready, "agent")} ready` : "No agent ready"}
        </>
      }
    >
      <ul className="uat-agents">
        {checks.map((check) => (
          <li key={check.connection_id}>
            <i className="uat-dot" data-ready={check.ready || undefined} />
            <b>{(check.mine && check.connection_name) || check.agent}</b>
            <small>
              {check.mine ? "Yours. " : "A teammate’s. "}
              {check.ready
                ? `Browser checked ${timeAgo(check.checked_at)}`
                : "Needs a browser check"}
            </small>
          </li>
        ))}
      </ul>
      <hr />
      <MenuAction onClick={onConnect}>
        <LineIcon name="plus" />
        Connect an agent
      </MenuAction>
    </PropertyMenu>
  );
}
