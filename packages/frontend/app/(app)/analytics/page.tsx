"use client";
import { ErrorBanner } from "@/components/ErrorBanner";
import { PageHeader } from "@/components/PageHeader";
import { useContainers } from "@/lib/containers";
import { AnalyticsWorkspace } from "./AnalyticsWorkspace";
import "./analytics.css";

export default function AnalyticsPage() {
  const { selected, error } = useContainers();
  if (selected) return <AnalyticsWorkspace key={selected.id} teamId={selected.id} />;
  return (
    <div className="work-page">
      <section className="work-list" aria-label="Analytics">
        <div className="work-head">
          <PageHeader>Analytics</PageHeader>
          <ErrorBanner message={error?.message} />
          {!error && (
            <p className="work-none work-wait" role="status">
              Loading analytics…
            </p>
          )}
        </div>
      </section>
    </div>
  );
}
