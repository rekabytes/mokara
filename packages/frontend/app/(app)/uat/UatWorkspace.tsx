"use client";
import { useCallback, useState } from "react";
import { AnimatePresence } from "framer-motion";
import { useLive } from "@/hooks/use-live";
import { api } from "@/lib/api";
import type { UatFlowDetail, UatWebsite } from "@/lib/uat";
import { UatConnectDialog } from "./UatConnectDialog";
import { UatList } from "./UatList";
import type { AgentSetup } from "./UatPage";
import { UatRunDialog } from "./UatRunDialog";
import { UatTest } from "./UatTest";
import { UatTestDialog } from "./UatTestDialog";
import { UatWebsiteDialog } from "./UatWebsiteDialog";
import type { UatFilter } from "./uat-model";

type Dialog =
  | { kind: "connect" }
  | { kind: "test"; flow: UatFlowDetail | null; websiteId: string | null }
  | { kind: "website"; website: UatWebsite }
  | {
      kind: "run";
      flowId: string;
      flowKey: string;
      fromStep: number;
      saved: boolean;
      /** The newest run when the dialog opened, to tell when another starts. */
      sinceRunId: string | null;
    };

const POLL_MS = 4000;

export function UatWorkspace({ teamId, setup }: { teamId: string; setup: AgentSetup }) {
  const [openId, setOpenId] = useState<string | null>(null);
  /** The row that gets focus back after "All tests". */
  const [leftId, setLeftId] = useState<string | null>(null);
  /** Raised to show a test from the start again, on its newest run. */
  const [visit, setVisit] = useState(0);
  const [filter, setFilter] = useState<UatFilter>("all");
  const [query, setQuery] = useState("");
  const [closed, setClosed] = useState<ReadonlySet<string>>(new Set());
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const waiting = dialog?.kind === "run" || dialog?.kind === "connect";
  const [running, setRunning] = useState(false);
  const overview = useLive(
    useCallback((signal) => api.uatOverview(teamId, signal), [teamId]),
    // Agents report over MCP, so ask while one is working or about to start.
    { every: running || waiting ? POLL_MS : null }
  );
  const { data, refresh } = overview;
  const busy = data?.flows.some((flow) => flow.latest_run?.status === "running") ?? false;
  if (busy !== running) setRunning(busy);

  const open = data?.flows.find((flow) => flow.id === openId) ?? null;
  const target =
    dialog?.kind === "run" ? data?.flows.find((flow) => flow.id === dialog.flowId) : undefined;
  const newest = target?.latest_run ?? null;

  const show = (id: string) => {
    setOpenId(id);
    setVisit((old) => old + 1);
  };
  const close = () => setDialog(null);
  const connect = () => setDialog({ kind: "connect" });

  return (
    <div className="work-page">
      {open ? (
        <UatTest
          key={`${open.id}:${visit}`}
          teamId={teamId}
          summary={open}
          onBack={() => {
            setLeftId(open.id);
            setOpenId(null);
          }}
          onEdit={(flow) => setDialog({ kind: "test", flow, websiteId: flow.website_id })}
          onRun={(fromStep) =>
            setDialog({
              kind: "run",
              flowId: open.id,
              flowKey: open.key,
              fromStep,
              saved: false,
              sinceRunId: open.latest_run?.id ?? null,
            })
          }
          onChanged={refresh}
        />
      ) : (
        <UatList
          overview={overview}
          filter={filter}
          query={query}
          closed={closed}
          focusId={leftId}
          onFilter={setFilter}
          onQuery={setQuery}
          onClosed={setClosed}
          onOpen={show}
          onNew={(websiteId) => setDialog({ kind: "test", flow: null, websiteId })}
          onEditWebsite={(website) => setDialog({ kind: "website", website })}
          onConnect={connect}
        />
      )}
      <AnimatePresence>
        {dialog?.kind === "connect" && (
          <UatConnectDialog
            key="connect"
            setup={setup}
            checks={data?.agent_checks ?? []}
            onClose={close}
          />
        )}
        {dialog?.kind === "test" && data && (
          <UatTestDialog
            key="test"
            teamId={teamId}
            websites={data.websites}
            flow={dialog.flow}
            websiteId={dialog.websiteId}
            onClose={close}
            onWebsiteAdded={refresh}
            onSaved={(saved) => {
              refresh();
              if (dialog.flow) return close();
              show(saved.id);
              setDialog({
                kind: "run",
                flowId: saved.id,
                flowKey: saved.key,
                fromStep: 1,
                saved: true,
                sinceRunId: null,
              });
            }}
            onDeleted={() => {
              setOpenId(null);
              close();
              refresh();
            }}
          />
        )}
        {dialog?.kind === "website" && (
          <UatWebsiteDialog
            key="website"
            teamId={teamId}
            website={dialog.website}
            tests={data?.flows.filter((flow) => flow.website_id === dialog.website.id).length ?? 0}
            onClose={close}
            onSaved={() => {
              close();
              refresh();
            }}
          />
        )}
        {dialog?.kind === "run" && (
          <UatRunDialog
            key="run"
            flowKey={dialog.flowKey}
            fromStep={dialog.fromStep}
            saved={dialog.saved}
            started={newest && newest.id !== dialog.sinceRunId ? newest : null}
            onConnect={connect}
            onView={() => {
              show(dialog.flowId);
              close();
            }}
            onClose={close}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
