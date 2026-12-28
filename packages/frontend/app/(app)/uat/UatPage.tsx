"use client";
import { ErrorBanner } from "@/components/ErrorBanner";
import { PageHeader } from "@/components/PageHeader";
import { useContainers } from "@/lib/containers";
import { UatWorkspace } from "./UatWorkspace";

export type AgentSetup = { endpoint: string | null; installSkill: string | null };

export function UatPage(setup: AgentSetup) {
  const { selected, error } = useContainers();
  if (selected) return <UatWorkspace key={selected.id} teamId={selected.id} setup={setup} />;
  return (
    <div className="work-page">
      <section className="work-list" aria-label="UAT">
        <div className="work-head">
          <PageHeader>UAT</PageHeader>
          <ErrorBanner message={error?.message} />
          {!error && (
            <p className="work-none work-wait" role="status">
              Loading your tests…
            </p>
          )}
        </div>
      </section>
    </div>
  );
}
