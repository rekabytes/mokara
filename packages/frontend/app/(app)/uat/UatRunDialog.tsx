"use client";
import { AppDialog } from "@/components/AppDialog";
import { CopyBox } from "@/components/CopyBox";
import { uatRunPrompt, type UatRunSummary } from "@/lib/uat";
import { StepMark } from "./UatBits";

/** Mokara can't start someone's agent, so this hands over the line to paste
 * and waits for the run to show up. */
export function UatRunDialog({
  flowKey,
  fromStep,
  saved,
  started,
  onConnect,
  onView,
  onClose,
}: {
  flowKey: string;
  fromStep: number;
  /** The test was just created. */
  saved: boolean;
  started: UatRunSummary | null;
  onConnect: () => void;
  onView: () => void;
  onClose: () => void;
}) {
  return (
    <AppDialog
      size="medium"
      title={
        saved
          ? "Test saved. Run it now?"
          : fromStep > 1
            ? `Run from step ${fromStep}`
            : "Run this test"
      }
      help="Paste this into Claude Code, Codex or the agent you connected. It opens its own browser and reports each step here."
      onSubmit={() => started && onView()}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="uat-link" onClick={onConnect}>
            Connect an agent
          </button>
          <button type="button" className="app-button is-quiet" onClick={onClose}>
            Close
          </button>
          {started && <button className="app-button">See the run</button>}
        </>
      }
    >
      <CopyBox value={uatRunPrompt(flowKey, fromStep)} autoFocus />
      <div className="uat-listening">
        <StepMark state={started ? "passed" : "running"} />
        <p role="status">
          {started ? `Run ${started.number} has started.` : "Waiting for your agent to start."}
        </p>
      </div>
    </AppDialog>
  );
}
