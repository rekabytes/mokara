"use client";
import { bytesText } from "@mokara/shared/format";
import { useEffect } from "react";
import Image from "next/image";
import { Avatar } from "@/components/Avatar";
import { LineIcon } from "@/components/LineIcon";
import { useDialogFocus } from "@/hooks/use-dialog-focus";
import { api } from "@/lib/api";
import type { WorkspaceFile } from "@/lib/api-types";
import { isImage, shortDate, type FileChange } from "./file-model";
import { PageArt } from "./file-icons";
import { ItemMenu } from "./ItemMenu";

function addedOn(iso: string) {
  const midnight = new Date().setHours(0, 0, 0, 0);
  const days = Math.round((midnight - new Date(iso).setHours(0, 0, 0, 0)) / 86_400_000);
  return days === 0 ? "Today" : days === 1 ? "Yesterday" : shortDate(iso);
}

export function FilePanel({
  file,
  teamId,
  workspace,
  folderName,
  owner,
  onFolder,
  onFull,
  onChange,
  onClose,
}: {
  file: WorkspaceFile;
  teamId: string;
  workspace: string;
  folderName: string | null;
  owner: boolean;
  onFolder: () => void;
  onFull: () => void;
  onChange: (change: FileChange) => void;
  onClose: () => void;
}) {
  const focus = useDialogFocus({ mediaQuery: "(max-width: 800px)" });
  const download = api.workspaceFileUrl(teamId, file.id, "download");

  // Escape closes the panel from anywhere on the page, unless something above
  // it is open. A document listener is outside React.
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      if (
        document.querySelector("[data-focus-scope]:not([data-file-panel]), [data-dropdown-menu]") ||
        document.activeElement instanceof HTMLInputElement
      )
        return;
      onClose();
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <aside
      ref={focus}
      data-focus-scope
      data-file-panel
      tabIndex={-1}
      aria-label="File details"
      className="work-detail"
    >
      <div className="work-detail-top file-panel-top">
        <ItemMenu
          item={{ ...file, kind: "files", parent: file.folder_id }}
          owner={owner}
          downloadUrl={download}
          onChange={onChange}
        />
        <button type="button" aria-label="Close file" onClick={onClose} className="app-icon-button">
          <LineIcon name="close" size={18} weight={2} />
        </button>
      </div>
      <div className="work-detail-body">
        <button
          type="button"
          className="file-shot"
          data-pdf={!isImage(file) || undefined}
          aria-label="Open full size"
          onClick={onFull}
        >
          {isImage(file) ? (
            <Image
              key={file.id}
              unoptimized
              width={1200}
              height={900}
              src={api.workspaceFileUrl(teamId, file.id, "preview")}
              alt=""
            />
          ) : (
            <PageArt />
          )}
        </button>
        <h2 className="file-title">{file.name}</h2>
        <div className="file-actions">
          <a className="app-button" href={download}>
            <LineIcon name="download" size={17} />
            Download
          </a>
          <button type="button" className="app-button is-quiet" onClick={onFull}>
            Open full size
          </button>
        </div>
        <dl className="app-props file-props">
          <dt>Type</dt>
          <dd>{isImage(file) ? "Image" : "PDF"}</dd>
          <dt>Size</dt>
          <dd>{bytesText(file.size_bytes)}</dd>
          <dt>Folder</dt>
          <dd>
            {folderName ? (
              <button type="button" className="file-link" onClick={onFolder}>
                {folderName}
              </button>
            ) : (
              "All files"
            )}
          </dd>
          <dt>Added by</dt>
          <dd>
            <Avatar name={file.uploader_name} />
            {file.uploader_name}
          </dd>
          <dt>Added</dt>
          <dd>{addedOn(file.created_at)}</dd>
        </dl>
      </div>
      <p className="file-shared">Everyone in {workspace} can open this file.</p>
    </aside>
  );
}
