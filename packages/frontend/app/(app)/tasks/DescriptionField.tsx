"use client";

import { useState } from "react";
import { TASK_DESCRIPTION_MAX_CHARACTERS } from "./task-content";
import { TaskMarkdown } from "./TaskMarkdown";

export function DescriptionField({
  value,
  onSave,
}: {
  value: string;
  onSave: (text: string) => void;
}) {
  // Read-only branch shows `value`, `startEdit()` seeds the draft — so nothing
  // has to copy `value` into `draft` behind the scenes.
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);

  function startEdit() {
    setDraft(value);
    setEditing(true);
  }

  function commit() {
    if (draft.trim().length > TASK_DESCRIPTION_MAX_CHARACTERS) return;
    setEditing(false);
    if (draft !== value) onSave(draft);
    else setDraft(value);
  }

  const length = draft.trim().length;
  const nearLimit = length > TASK_DESCRIPTION_MAX_CHARACTERS * 0.9;

  if (editing) {
    return (
      <>
        <textarea
          autoFocus
          data-tour="drawer-description"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              e.preventDefault();
              setDraft(value);
              setEditing(false);
            }
            // Owner (2026-09-10): Enter saves, Shift+Enter is a newline — the
            // chat-input grammar, since ⌘+Enter was undiscoverable. ⌘/Ctrl+Enter
            // still saves (same action, and it matches the composer's hint).
            else if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              commit();
            }
          }}
          aria-label="Task description (Markdown supported)"
          aria-describedby={nearLimit ? "task-description-limit" : undefined}
          aria-invalid={length > TASK_DESCRIPTION_MAX_CHARACTERS}
          rows={8}
          placeholder="Add a description"
          className="task-desc-input"
        />
        {nearLimit && (
          <p id="task-description-limit" role="status" className="task-limit">
            {length.toLocaleString()} of {TASK_DESCRIPTION_MAX_CHARACTERS.toLocaleString()}{" "}
            characters
          </p>
        )}
      </>
    );
  }

  return (
    <section className="task-desc" data-tour="drawer-description" aria-label="Description">
      {value ? (
        <div
          onClick={(event) => {
            // Links and read-only Markdown checkboxes keep their own behavior.
            if (
              event.target instanceof Element &&
              event.target.closest("a, button, input, pre, .task-markdown-table")
            )
              return;
            startEdit();
          }}
          className="task-desc-text"
        >
          <TaskMarkdown>{value}</TaskMarkdown>
        </div>
      ) : null}
      {/* With text, this is the keyboard's way in; it shows on focus. */}
      <button
        type="button"
        onClick={startEdit}
        className={value ? "task-desc-edit" : "task-desc-add"}
      >
        {value ? "Edit description" : "Add a description"}
      </button>
    </section>
  );
}
