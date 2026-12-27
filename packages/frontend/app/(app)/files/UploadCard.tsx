"use client";
import { count } from "@mokara/shared/format";
import { LineIcon } from "@/components/LineIcon";
import type { Upload } from "./use-files";

export function UploadCard({
  uploads,
  onRetry,
  onClose,
}: {
  uploads: Upload[];
  onRetry: (upload: Upload) => void;
  onClose: () => void;
}) {
  const active = uploads.filter((u) => u.status !== "done" && u.status !== "failed").length;
  const failed = uploads.some((u) => u.status === "failed");
  return (
    <section className="upload-card" aria-label="Uploads">
      <header>
        <h2 role="status">
          {active
            ? `Uploading ${count(active, "file")}`
            : failed
              ? "Some files didn’t upload"
              : "Uploads finished"}
        </h2>
        {!active && (
          <button
            type="button"
            className="app-icon-button"
            aria-label="Close uploads"
            onClick={onClose}
          >
            <LineIcon name="close" size={17} weight={2} />
          </button>
        )}
      </header>
      <ul>
        {uploads.map((upload) => {
          const percent = Math.round(upload.progress * 100);
          return (
            <li key={upload.id}>
              <strong title={upload.file.name}>{upload.file.name}</strong>
              {upload.status === "failed" ? (
                !upload.refused && (
                  <button type="button" className="file-link" onClick={() => onRetry(upload)}>
                    Try again
                  </button>
                )
              ) : upload.status === "done" ? (
                <span className="upload-done" role="img" aria-label="Uploaded">
                  <LineIcon name="tick" size={17} weight={2.4} />
                </span>
              ) : (
                <small>
                  {upload.status === "queued"
                    ? "Waiting"
                    : upload.status === "processing"
                      ? "Saving"
                      : `${percent}%`}
                </small>
              )}
              {upload.status === "failed" && <p>{upload.error}</p>}
              {(upload.status === "uploading" || upload.status === "processing") && (
                <span
                  className="app-meter"
                  role="progressbar"
                  aria-label={`Uploading ${upload.file.name}`}
                  aria-valuenow={percent}
                  aria-valuemin={0}
                  aria-valuemax={100}
                >
                  <i style={{ width: `${percent}%` }} />
                </span>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
