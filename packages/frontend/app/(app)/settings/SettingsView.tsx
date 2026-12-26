"use client";
import { useEffect, useState, useSyncExternalStore } from "react";
import { motion } from "framer-motion";
import { ErrorBanner } from "@/components/ErrorBanner";
import { LineIcon } from "@/components/LineIcon";
import { PageHeader } from "@/components/PageHeader";
import { SidePanel } from "@/components/SidePanel";
import { useAsyncError } from "@/hooks/useAsyncError";
import { useContainers } from "@/lib/containers";
import { DUR, snap } from "@/lib/motion";
import { AgentDialogs, type AgentDialog } from "./AgentDialogs";
import { AgentPanel } from "./AgentPanel";
import { AgentsTab } from "./AgentsTab";
import { GitHubTab } from "./GitHubTab";
import { PlanTab } from "./PlanTab";
import { ProfileTab } from "./ProfileTab";
import { NoticeLine } from "./Section";
import { SignInTab } from "./SignInTab";
import { landing, TABS, tabFromHash, type Tab } from "./settings-model";
import { useAgents } from "./use-agents";
import { useGitHub } from "./use-github";
import { useSettingsBilling } from "./use-settings-billing";
import { useSettingsDevices } from "./use-settings-devices";

function watchAddress(changed: () => void) {
  window.addEventListener("hashchange", changed);
  window.addEventListener("popstate", changed);
  return () => {
    window.removeEventListener("hashchange", changed);
    window.removeEventListener("popstate", changed);
  };
}
const readHash = () => window.location.hash;
const noHash = () => "";
function setHash(tab: Tab) {
  window.history.replaceState(null, "", `/settings#${tab}`);
  // Replacing the address is silent, so say it changed.
  window.dispatchEvent(new HashChangeEvent("hashchange"));
}

export function SettingsView({
  contactEmail,
  endpoint,
}: {
  contactEmail: string | null;
  endpoint: string | null;
}) {
  const { containers } = useContainers();
  const { error, clearError, run } = useAsyncError();
  // The open tab lives in the address, so other pages can link straight to it.
  const hash = useSyncExternalStore(watchAddress, readHash, noHash);
  const [arrival] = useState(() =>
    typeof window === "undefined" ? null : landing(window.location.search)
  );
  const [arrived, setArrived] = useState(true);
  const tab = tabFromHash(hash) ?? arrival?.tab ?? "profile";
  const [agentId, setAgentId] = useState<string | null>(null);
  const [dialog, setDialog] = useState<AgentDialog | null>(null);

  const devices = useSettingsDevices({ run, clearError });
  const billing = useSettingsBilling({ run, clearError, containers, start: arrival?.start });
  const github = useGitHub();
  const agents = useAgents();
  const agent = tab === "agents" ? agents.list?.find((row) => row.id === agentId) : undefined;

  // Drop the one-time result from the address, or a reload would show it again.
  useEffect(() => {
    if (arrival) setHash(arrival.tab);
  }, [arrival]);

  const show = (next: Tab) => {
    setAgentId(null);
    setArrived(false);
    clearError();
    setHash(next);
  };
  const notice = arrived && arrival?.tab === tab ? arrival.notice : null;

  return (
    <div className="work-page">
      <section className="work-list" aria-label="Settings">
        <div className="work-head is-tight">
          <PageHeader
            actions={
              tab === "agents" &&
              agents.list &&
              agents.list.length > 0 && (
                <button
                  type="button"
                  className="app-button"
                  aria-label="Connect an agent"
                  onClick={() => setDialog({ kind: "connect" })}
                >
                  <LineIcon name="plus" weight={2.4} />
                  <span>Connect an agent</span>
                </button>
              )
            }
          >
            Settings
          </PageHeader>
          <div className="work-tools settings-tools">
            <div className="work-tabs" role="group" aria-label="Show">
              {TABS.map(({ id, label }) => (
                <button key={id} type="button" aria-pressed={tab === id} onClick={() => show(id)}>
                  {label}
                  {tab === id && (
                    <motion.span
                      layoutId="settings-tab-line"
                      className="work-tab-line"
                      transition={snap(DUR.base)}
                    />
                  )}
                </button>
              ))}
            </div>
          </div>
        </div>
        <div key={tab} className="work-scroll">
          <div className="settings-body" data-wide={tab === "agents" || undefined}>
            <NoticeLine notice={notice} />
            <ErrorBanner className="mt-4" message={error?.message} />
            {tab === "profile" && <ProfileTab contactEmail={contactEmail} />}
            {tab === "sign-in" && <SignInTab devices={devices} />}
            {tab === "plan" && <PlanTab {...billing} containers={containers} />}
            {tab === "github" && <GitHubTab github={github} />}
            {tab === "agents" && (
              <AgentsTab
                agents={agents}
                containers={containers}
                openId={agent?.id}
                onOpen={setAgentId}
                onConnect={() => setDialog({ kind: "connect" })}
              />
            )}
          </div>
        </div>
      </section>

      <SidePanel>
        {agent && (
          <AgentPanel
            key={agent.id}
            agent={agent}
            containers={containers}
            onRemove={() => setDialog({ kind: "remove", agent })}
            onClose={() => setAgentId(null)}
          />
        )}
      </SidePanel>
      <AgentDialogs
        dialog={dialog}
        endpoint={endpoint}
        containers={containers}
        onDialog={setDialog}
        onChanged={() => {
          setAgentId(null);
          agents.refresh();
        }}
      />
    </div>
  );
}
