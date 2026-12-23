"use client";
import { useContainers } from "@/lib/containers";
import { PageHeader } from "@/components/PageHeader";
import { ErrorBanner } from "@/components/ErrorBanner";
import { FilesWorkspace } from "./FilesWorkspace";
import "./files.css";
export default function FilesPage() {
  const { selected, error } = useContainers();
  if (selected)
    return <FilesWorkspace key={selected.id} teamId={selected.id} workspace={selected.name} />;
  return (
    <div className="work-page">
      <section className="work-list" aria-label="Files">
        <div className="work-head">
          <PageHeader>mDrive</PageHeader>
          <ErrorBanner message={error?.message} />
          {!error && (
            <p className="work-none work-wait" role="status">
              Loading files…
            </p>
          )}
        </div>
      </section>
    </div>
  );
}
