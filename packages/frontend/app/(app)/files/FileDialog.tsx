"use client";
import { TEXT } from "@mokara/shared/limits";
import { useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { ErrorBanner } from "@/components/ErrorBanner";
import { LineIcon } from "@/components/LineIcon";
import { useDialogFocus } from "@/hooks/use-dialog-focus";
import { backdropVariants, reducedSheetVariants, sheetVariants } from "@/lib/motion";
import type { WorkspaceFolder } from "@/lib/api-types";
import { folderTree, moveDestinations, type FileDialog as Dialog } from "./file-model";
import { FolderMark } from "./file-icons";

function wording(dialog: Dialog, inFolder: string | null, days: number) {
  if (dialog.action === "create")
    return {
      title: "New folder",
      body: inFolder ? `It goes inside ${inFolder}.` : null,
      submit: "Create folder",
    };
  const { name, kind } = dialog.item;
  const folder = kind === "folders";
  switch (dialog.action) {
    case "rename":
      return { title: folder ? "Rename folder" : "Rename file", body: null, submit: "Save name" };
    case "move":
      return { title: `Move “${name}”`, body: "Choose where it goes.", submit: "Move here" };
    case "trash":
      return {
        title: `Move “${name}” to Trash?`,
        body: `You can restore it for ${days} days. ${folder ? "Everything inside goes with it. " : ""}It still uses storage until it is deleted for good.`,
        submit: "Move to Trash",
      };
    case "delete":
      return {
        title: `Delete “${name}” for good?`,
        body: `This can’t be undone.${folder ? " Everything inside is deleted too." : ""} The storage it used is freed.`,
        submit: "Delete for good",
      };
  }
}

export function FileDialog({
  dialog,
  folders,
  inFolder,
  trashDays,
  busy,
  error,
  onSubmit,
  onClose,
}: {
  dialog: Dialog;
  folders: WorkspaceFolder[];
  /** The open folder, where a new one is made. */
  inFolder: string | null;
  trashDays: number;
  busy: boolean;
  error?: string;
  onSubmit: (value: string) => Promise<boolean>;
  onClose: () => void;
}) {
  const [value, setValue] = useState(
    dialog.action === "rename"
      ? dialog.item.name
      : dialog.action === "move"
        ? (dialog.item.parent ?? "")
        : ""
  );
  const focus = useDialogFocus(),
    reduced = useReducedMotion();
  const { title, body, submit } = wording(dialog, inFolder, trashDays);
  const danger = dialog.action === "delete" || dialog.action === "trash";
  const named = dialog.action === "create" || dialog.action === "rename";
  const unchanged =
    (named && !value.trim()) ||
    (dialog.action === "move" && value === (dialog.item.parent ?? "")) ||
    (dialog.action === "rename" && value.trim() === dialog.item.name);
  return (
    <motion.div
      ref={focus}
      data-focus-scope
      role="dialog"
      aria-modal="true"
      aria-labelledby="files-dialog-title"
      tabIndex={-1}
      className="app-dialog"
      variants={backdropVariants}
      initial="hidden"
      animate="visible"
      exit="exit"
      onKeyDown={(event) => {
        if (event.key !== "Escape") return;
        event.preventDefault();
        if (!busy) onClose();
      }}
    >
      <div className="app-dialog-scrim" onClick={busy ? undefined : onClose} />
      <motion.form
        className="app-dialog-card"
        variants={reduced ? reducedSheetVariants : sheetVariants}
        onSubmit={async (event) => {
          event.preventDefault();
          if (!busy && !unchanged && (await onSubmit(value))) onClose();
        }}
      >
        <div className="app-dialog-body">
          <h2 id="files-dialog-title">{title}</h2>
          {body && <p>{body}</p>}
          {named && (
            <label className="app-dialog-field">
              Name
              <input
                data-autofocus
                value={value}
                onChange={(event) => setValue(event.target.value)}
                // Typing replaces the name and keeps the file's ending.
                onFocus={(event) => {
                  const end = event.target.value.lastIndexOf(".");
                  const file = dialog.action === "rename" && dialog.item.kind === "files";
                  event.target.setSelectionRange(
                    0,
                    file && end > 0 ? end : event.target.value.length
                  );
                }}
                autoComplete="off"
                maxLength={TEXT.fileName}
                disabled={busy}
              />
            </label>
          )}
          {dialog.action === "move" && (
            <div className="folder-tree" role="radiogroup" aria-label="Destination">
              {[
                { id: "", name: "All files", depth: 0 },
                ...folderTree(moveDestinations(folders, dialog.item)).map(({ folder, depth }) => ({
                  id: folder.id,
                  name: folder.name,
                  depth,
                })),
              ].map((place) => (
                <label key={place.id} style={{ paddingLeft: 10 + Math.min(place.depth, 6) * 22 }}>
                  <input
                    type="radio"
                    name="destination"
                    className="sr-only"
                    data-autofocus={place.id === value || undefined}
                    checked={place.id === value}
                    onChange={() => setValue(place.id)}
                    disabled={busy}
                  />
                  <FolderMark />
                  <span>{place.name}</span>
                  {place.id === (dialog.item.parent ?? "") ? (
                    <small>Here now</small>
                  ) : (
                    place.id === value && <LineIcon name="tick" weight={2.4} />
                  )}
                </label>
              ))}
            </div>
          )}
          <ErrorBanner className="mt-4" message={error} />
        </div>
        <footer>
          <button
            type="button"
            className="app-button is-quiet"
            data-autofocus={danger || undefined}
            disabled={busy}
            onClick={onClose}
          >
            Cancel
          </button>
          <button
            className={`app-button ${danger ? "is-danger" : ""}`}
            disabled={busy || unchanged}
          >
            {busy ? "Saving…" : submit}
          </button>
        </footer>
      </motion.form>
    </motion.div>
  );
}
