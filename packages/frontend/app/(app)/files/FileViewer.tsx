"use client";
import { isImage } from "@mokara/shared/options";
import { bytesText } from "@mokara/shared/format";
import { useState } from "react";
import Image from "next/image";
import { motion } from "framer-motion";
import { LineIcon } from "@/components/LineIcon";
import { api } from "@/lib/api";
import type { WorkspaceFile } from "@/lib/api-types";
import { backdropVariants } from "@/lib/motion";
import { useDialogFocus } from "@/hooks/use-dialog-focus";

/** One file over the whole window, on a dark ground, with the files next to it
 * one arrow away. */
export function FileViewer({
  file,
  teamId,
  onStep,
  onClose,
}: {
  file: WorkspaceFile;
  teamId: string;
  /** Missing when this is the only file. */
  onStep?: (by: 1 | -1) => void;
  onClose: () => void;
}) {
  const focus = useDialogFocus();
  return (
    <motion.section
      ref={focus}
      data-focus-scope
      role="dialog"
      aria-modal="true"
      aria-labelledby="file-viewer-title"
      tabIndex={-1}
      className="file-viewer"
      variants={backdropVariants}
      initial="hidden"
      animate="visible"
      exit="exit"
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.preventDefault();
          onClose();
        } else if (event.key === "ArrowLeft") onStep?.(-1);
        else if (event.key === "ArrowRight") onStep?.(1);
      }}
    >
      <header>
        <div>
          <h2 id="file-viewer-title">{file.name}</h2>
          <p>
            {bytesText(file.size_bytes)}, added by {file.uploader_name}
          </p>
        </div>
        <a
          className="app-icon-button"
          aria-label="Download"
          href={api.workspaceFileUrl(teamId, file.id, "download")}
        >
          <LineIcon name="download" size={20} />
        </a>
        <button
          type="button"
          data-autofocus
          className="app-icon-button"
          aria-label="Close full size"
          onClick={onClose}
        >
          <LineIcon name="close" size={20} weight={2} />
        </button>
      </header>
      <div
        className="file-viewer-stage"
        onClick={(event) => {
          if (event.target === event.currentTarget) onClose();
        }}
      >
        {onStep && (
          <button
            type="button"
            className="app-icon-button"
            aria-label="Previous file"
            onClick={() => onStep(-1)}
          >
            <LineIcon name="back" size={22} weight={2} />
          </button>
        )}
        <Picture key={file.id} file={file} teamId={teamId} />
        {onStep && (
          <button
            type="button"
            className="app-icon-button"
            aria-label="Next file"
            onClick={() => onStep(1)}
          >
            <LineIcon name="forward" size={22} weight={2} />
          </button>
        )}
      </div>
    </motion.section>
  );
}

function Picture({ file, teamId }: { file: WorkspaceFile; teamId: string }) {
  const [failed, setFailed] = useState(false);
  const url = api.workspaceFileUrl(teamId, file.id, "preview");
  if (failed) return <p role="alert">This file can’t be shown here. Download it to open it.</p>;
  if (!isImage(file)) return <iframe title={file.name} src={url} />;
  return (
    <Image
      unoptimized
      width={1200}
      height={900}
      alt={file.name}
      src={url}
      onError={() => setFailed(true)}
    />
  );
}
