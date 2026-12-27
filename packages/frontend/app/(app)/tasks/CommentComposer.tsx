"use client";

import { bytesText } from "@mokara/shared/format";
import { FILES } from "@mokara/shared/limits";
import { LineIcon } from "@/components/LineIcon";
import { useRef, useState } from "react";
import type { Comment } from "@/lib/api";

export function CommentComposer({
  replyTo,
  onCancelReply,
  onSubmit,
  disabled = false,
}: {
  disabled?: boolean;
  replyTo: Comment | null;
  onCancelReply: () => void;
  onSubmit: (body: string, parentId?: string, files?: File[]) => Promise<boolean>;
}) {
  const [draft, setDraft] = useState(() =>
    // The mention is the initial value, not a value copied in later. Combined
    // with the `key` at the call site (which remounts this composer whenever
    // the reply target changes), that replaces an effect whose whole job was
    // "when replyTo changes, overwrite the draft and focus".
    replyTo ? `@${replyTo.author.username} ` : ""
  );
  // PRD-11: images and PDFs ride along with the text. They upload after the
  // comment exists, so they're held here as raw Files until submit.
  const [files, setFiles] = useState<File[]>([]);
  const fileRef = useRef<HTMLInputElement>(null);

  const pending = useRef(false);
  const [submitting, setSubmitting] = useState(false);

  async function submit() {
    if (disabled || pending.current) return;
    const body = draft.trim();
    if (!body) return;
    // Threading is one level deep — replying to a reply targets the root.
    pending.current = true;
    setSubmitting(true);
    try {
      const posted = await onSubmit(
        body,
        replyTo ? (replyTo.parent_id ?? replyTo.id) : undefined,
        files.length > 0 ? files : undefined
      );
      if (posted) {
        setDraft("");
        setFiles([]);
      }
    } finally {
      pending.current = false;
      setSubmitting(false);
    }
  }

  function cancelReply() {
    onCancelReply();
    setDraft("");
  }

  const busy = disabled || submitting;

  return (
    // PRD-13: the walkthrough frames the composer as a whole on an ACT step, so
    // typing, the paperclip (never required) and the Comment button are all
    // live at once.
    <div className="task-say" data-tour="drawer-composer" aria-busy={busy}>
      {replyTo && (
        <div className="mb-1.5 flex items-center justify-between rounded-md bg-[var(--color-surface)] px-2.5 py-1.5">
          <span className="truncate text-[0.86rem] text-[var(--color-ink-muted)]">
            Replying to{" "}
            <span className="font-medium text-[var(--color-accent)]">
              @{replyTo.author.username}
            </span>
          </span>
          <button
            type="button"
            aria-label="Cancel reply"
            disabled={busy}
            onClick={cancelReply}
            className="grid size-5 shrink-0 cursor-pointer place-items-center rounded text-[var(--color-ink-faint)] hover:bg-[var(--color-surface-2)] hover:text-[var(--color-ink)]"
          >
            <LineIcon name="close" size={12} weight={2.2} />
          </button>
        </div>
      )}
      {files.length > 0 && (
        <div className="mb-2 flex flex-wrap gap-1.5">
          {files.map((f, i) => (
            <span
              key={`${f.name}-${i}`}
              className="flex max-w-full items-center gap-1 rounded-full border border-[var(--color-border-soft)] bg-[var(--color-surface)] px-2 py-[0.15rem] text-[0.86rem] text-[var(--color-ink-muted)]"
            >
              <span className="min-w-0 truncate">{f.name}</span>
              <button
                type="button"
                aria-label={`Remove ${f.name}`}
                disabled={busy}
                onClick={() => setFiles((prev) => prev.filter((_, j) => j !== i))}
                className="grid size-6 shrink-0 cursor-pointer place-items-center rounded-full text-[var(--color-ink-faint)] hover:bg-[var(--color-surface-2)] hover:text-[var(--color-danger)]"
              >
                <LineIcon name="close" size={12} weight={2.2} />
              </button>
            </span>
          ))}
        </div>
      )}
      <div className="task-say-line">
        {/* PRD-11: images and PDFs ride along with the text; the route rejects
            anything else, so the picker narrows the obvious paths and the
            server stays the only judge. */}
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          aria-label="Attach an image or PDF"
          title={`Images: up to ${bytesText(FILES.taskImageBytes)} each. PDFs: your workspace owner’s plan limit.`}
          disabled={busy}
          className="app-icon-button"
        >
          <LineIcon name="paperclip" size={17} />
        </button>
        <input
          ref={fileRef}
          type="file"
          disabled={busy}
          multiple
          accept="image/png,image/jpeg,image/gif,image/webp,application/pdf"
          className="hidden"
          onChange={(e) => {
            const picked = e.target.files;
            if (picked && picked.length > 0) {
              setFiles((prev) => [...prev, ...Array.from(picked)]);
            }
            e.target.value = "";
          }}
        />
        <textarea
          disabled={busy}
          // Only when replying — otherwise opening a task drawer would yank
          // focus into the comment box. Caret lands at the end of the seeded
          // mention, which is where the old setSelectionRange put it.
          autoFocus={replyTo !== null}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
              e.preventDefault();
              submit();
            } else if (e.key === "Escape" && replyTo) {
              e.preventDefault();
              cancelReply();
            }
          }}
          aria-label="Comment (Markdown supported)"
          rows={1}
          placeholder={replyTo ? `Reply to @${replyTo.author.username}` : "Write a comment"}
          className="task-say-text"
        />
        <button
          type="button"
          onClick={submit}
          disabled={busy || !draft.trim()}
          title="⌘+Enter"
          className="app-button is-quiet"
        >
          Send
        </button>
      </div>
    </div>
  );
}
