"use client";
import { PageHeader } from "@/components/PageHeader";
import { ErrorBanner } from "@/components/ErrorBanner";
import { useContainers } from "@/lib/containers";
import { UatWorkspace } from "./UatWorkspace";

export function UatPage({
  endpoint,
  skillUrl,
}: {
  endpoint: string | null;
  skillUrl: string | null;
}) {
  const { selected, error } = useContainers();
  return (
    <>
      <PageHeader>UAT</PageHeader>
      {error && <ErrorBanner message={error.message} />}
      {selected ? (
        <UatWorkspace
          key={selected.id}
          teamId={selected.id}
          name={selected.name}
          endpoint={endpoint}
          skillUrl={skillUrl}
        />
      ) : (
        <p role="status">Loading your workspace…</p>
      )}
    </>
  );
}
