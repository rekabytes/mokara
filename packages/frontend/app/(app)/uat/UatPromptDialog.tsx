"use client";
import { uatRunPrompt, type UatRunSummary } from "@/lib/uat";
import { runLabel } from "./uat-model";
import { CopyButton, UatDialog } from "./UatDialog";
import { TickIcon } from "./UatBits";

export function UatPromptDialog({
  flowKey,
  fromStep,
  saved,
  started,
  onView,
  onClose,
}: {
  flowKey: string;
  fromStep: number | null;
  saved: string | null;
  started: UatRunSummary | null;
  onView: () => void;
  onClose: () => void;
}) {
  const prompt = uatRunPrompt(flowKey, fromStep ?? undefined);
  return (
    <UatDialog
      title={fromStep && fromStep > 1 ? `Re-run from step ${fromStep}` : "Run in your agent"}
      description={
        <>
          Mokara can&apos;t start your agent. Paste this into Codex, Claude Code or another agent
          with the <span className="uat-mono">mokara-uat</span> skill. It reads the flow from
          Mokara, runs it in the agent&apos;s browser and reports each step back here.
        </>
      }
      onClose={onClose}
      footer={
        <>
          {started && (
            <button type="button" className="btn-base btn-primary" onClick={onView}>
              View run #{started.number}
            </button>
          )}
          <button type="button" className="btn-base btn-ghost" onClick={onClose}>
            Close
          </button>
        </>
      }
    >
      {saved && (
        <p className="uat-saved">
          <TickIcon />
          {saved}
        </p>
      )}
      <div className="uat-cmd">
        <code>{prompt}</code>
        <CopyButton value={prompt} primary />
      </div>
      <p className="uat-waiting" data-active={started !== null}>
        <span className="uat-spin" aria-hidden="true" />
        <span role="status">
          {started
            ? `Run #${started.number}: ${runLabel(started)} (${started.passed + started.failed + started.blocked + started.skipped} of ${started.total} steps reported)`
            : "Results show up on this page as soon as the agent starts."}
        </span>
      </p>
    </UatDialog>
  );
}
