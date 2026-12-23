"use client";
import { useCallback, useRef } from "react";
import { LineIcon } from "@/components/LineIcon";
import { fileSize } from "@/components/support/file-size";

export type PendingFile = { file: File; id: string; done: boolean };

/** Drawn on a canvas because the page's security policy blocks `blob:` images. */
function Thumbnail({ file }: { file: File }) {
  const draw = useCallback(
    (canvas: HTMLCanvasElement | null) => {
      if (!canvas) return;
      let active = true;
      createImageBitmap(file).then(
        (image) => {
          if (active) {
            const { width, height } = canvas;
            const scale = Math.max(width / image.width, height / image.height);
            canvas
              .getContext("2d")
              ?.drawImage(image, 0, 0, image.width * scale, image.height * scale);
          }
          image.close();
        },
        // A picture the browser can't read keeps its empty tile and name.
        () => undefined
      );
      return () => {
        active = false;
      };
    },
    [file]
  );
  return <canvas ref={draw} width={108} height={80} aria-hidden="true" />;
}

export function AttachmentPicker({
  files,
  maxFiles,
  maxBytes,
  accept,
  onAdd,
  onRemove,
}: {
  files: PendingFile[];
  maxFiles: number;
  maxBytes: number;
  accept: string;
  onAdd: (files: File[]) => void;
  onRemove: (id: string) => void;
}) {
  const input = useRef<HTMLInputElement>(null),
    add = useRef<HTMLButtonElement>(null);
  return (
    <div
      onDragOver={(event) => event.preventDefault()}
      onDrop={(event) => {
        event.preventDefault();
        onAdd(Array.from(event.dataTransfer.files));
      }}
    >
      {files.map((item) => (
        <div className="ct-file" key={item.id}>
          {item.file.type.startsWith("image/") ? (
            <Thumbnail file={item.file} />
          ) : (
            <i>
              <LineIcon name="file" size={20} />
            </i>
          )}
          <span>
            {item.file.name}
            <small>{fileSize(item.file.size)}</small>
          </span>
          <button
            type="button"
            aria-label={`Remove ${item.file.name}`}
            onClick={() => {
              onRemove(item.id);
              add.current?.focus();
            }}
          >
            <LineIcon name="close" weight={2} />
          </button>
        </div>
      ))}
      <button ref={add} type="button" className="ct-attach" onClick={() => input.current?.click()}>
        <LineIcon name="paperclip" size={20} />
        {files.length ? "Add another file" : "Add a screenshot or file"}
        <small>
          Up to {maxFiles} images or PDFs, {Math.round(maxBytes / 1024 ** 2)} MB each
        </small>
      </button>
      <input
        ref={input}
        hidden
        type="file"
        tabIndex={-1}
        aria-hidden="true"
        multiple
        accept={accept}
        onChange={(event) => {
          onAdd(Array.from(event.target.files ?? []));
          event.target.value = "";
        }}
      />
    </div>
  );
}
