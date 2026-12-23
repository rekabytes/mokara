"use client";
import { ErrorBanner } from "@/components/ErrorBanner";
import { PageHeader } from "@/components/PageHeader";
import { useContainers } from "@/lib/containers";
import { SupportWorkspace } from "./SupportWorkspace";
import "@/components/support/ticket-card.css";
import "./support.css";
export default function SupportPage() {
  const { selected, error } = useContainers();
  if (selected) return <SupportWorkspace key={selected.id} teamId={selected.id} />;
  return (
    <div className="work-page">
      <section className="work-list" aria-label="Support">
        <div className="work-head">
          <PageHeader>Support</PageHeader>
          <ErrorBanner message={error?.message} />
          {!error && (
            <p className="work-none work-wait" role="status">
              Loading tickets…
            </p>
          )}
        </div>
      </section>
    </div>
  );
}
