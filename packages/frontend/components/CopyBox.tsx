"use client";
import { useState } from "react";

/** Something to paste elsewhere, with its copy button. */
export function CopyBox({ value, autoFocus = false }: { value: string; autoFocus?: boolean }) {
  const [state, setState] = useState<"idle" | "done" | "failed">("idle");
  return (
    <div className="app-copy">
      <code>{value}</code>
      <button
        type="button"
        className="app-button"
        data-autofocus={autoFocus || undefined}
        onBlur={() => setState("idle")}
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(value);
            setState("done");
          } catch {
            setState("failed");
          }
        }}
      >
        <span role="status">
          {state === "done" ? "Copied" : state === "failed" ? "Select and copy" : "Copy"}
        </span>
      </button>
    </div>
  );
}
