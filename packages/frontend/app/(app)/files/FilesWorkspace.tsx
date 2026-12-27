"use client";
import { bytesText } from "@mokara/shared/format";
import { useCallback, useRef, useState, type DragEvent } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ErrorBanner } from "@/components/ErrorBanner";
import { LineIcon } from "@/components/LineIcon";
import { PageHeader } from "@/components/PageHeader";
import { MenuItem, PropertyMenu } from "@/components/PropertyMenu";
import type { FileQuery, WorkspaceFile } from "@/lib/api-types";
import { DUR, noMotion, snap, taskPanelVariants } from "@/lib/motion";
import { useFiles } from "./use-files";
import {
  ACCEPTED,
  breadcrumbs,
  count,
  visibleFolders,
  type FileChange,
  type FileDialog as Dialog,
} from "./file-model";
import { Directory } from "./Directory";
import { FileDialog } from "./FileDialog";
import { FilePanel } from "./FilePanel";
import { FileViewer } from "./FileViewer";
import { StorageMeter } from "./StorageMeter";
import { UploadCard } from "./UploadCard";

const TYPES: { id: NonNullable<FileQuery["type"]>; label: string }[] = [
  { id: "all", label: "All types" },
  { id: "images", label: "Images" },
  { id: "pdf", label: "PDFs" },
];
const SORTS: { id: NonNullable<FileQuery["sort"]>; label: string }[] = [
  { id: "newest", label: "Newest" },
  { id: "oldest", label: "Oldest" },
  { id: "name", label: "Name" },
  { id: "largest", label: "Largest" },
];
const hasFiles = (event: DragEvent) => event.dataTransfer.types.includes("Files");

export function FilesWorkspace({ teamId, workspace }: { teamId: string; workspace: string }) {
  const files = useFiles(teamId),
    { data, drive, query } = files;
  const reduced = useReducedMotion();
  const [layout, setLayout] = useState<"list" | "grid">("list");
  const [dialog, setDialog] = useState<Dialog | null>(null);
  // A copy, so the panel stays while the list around it reloads.
  const [open, setOpen] = useState<WorkspaceFile | null>(null);
  const [full, setFull] = useState(false);
  const [dropping, setDropping] = useState(false);
  // dragenter and dragleave fire for every child, so only their balance says
  // whether the pointer is still over the page.
  const dragDepth = useRef(0);
  const input = useRef<HTMLInputElement>(null);

  const trash = query.view === "trash";
  const owner = drive?.role === "owner";
  const folders = drive?.folders ?? [];
  const shown = data ? visibleFolders(folders, { ...query, q: files.search }) : [];
  const canUpload = Boolean(drive?.storage_configured) && !trash;
  const trail = files.search ? [] : breadcrumbs(folders, query.folder_id ?? null);
  const filtered = Boolean(files.search) || query.type !== "all";
  const pages = data ? Math.max(1, Math.ceil(data.total / data.page_size)) : 1;
  const file = open && (data?.files.find((f) => f.id === open.id) ?? open);

  const closeFile = useCallback(() => {
    setOpen(null);
    setFull(false);
  }, []);
  const go = (folderId: string | null) => {
    closeFile();
    files.navigate(folderId);
  };
  const changeView = (view: "files" | "trash") => {
    closeFile();
    files.setSearch("");
    files.setQuery({ ...query, view, folder_id: undefined, page: 1 });
  };
  const change = (next: FileChange) => {
    files.clearError();
    if (next.action === "restore") void files.act(next);
    else setDialog(next);
  };
  const submit = async (current: Dialog, value: string) => {
    if (!(await files.act(current, value))) return false;
    if (open && "item" in current && current.item.id === open.id) {
      if (current.action === "rename") setOpen({ ...open, name: value.trim() });
      else if (current.action === "move") setOpen({ ...open, folder_id: value || null });
      else closeFile();
    }
    return true;
  };
  const step = (by: 1 | -1) => {
    if (!data || !open) return;
    const at = data.files.findIndex((f) => f.id === open.id);
    setOpen(data.files[(at + by + data.files.length) % data.files.length] ?? open);
  };
  const pickFiles = () => input.current?.click();
  const endDrag = () => {
    dragDepth.current = 0;
    setDropping(false);
  };
  const newFolder = () => change({ action: "create" });

  return (
    <div className="work-page">
      <section
        className="work-list"
        aria-label="Files"
        onDragEnter={(event) => {
          if (!canUpload || !hasFiles(event)) return;
          dragDepth.current += 1;
          setDropping(true);
        }}
        onDragLeave={(event) => {
          if (!canUpload || !hasFiles(event)) return;
          dragDepth.current -= 1;
          if (dragDepth.current <= 0) endDrag();
        }}
        onDragOver={(event) => {
          if (hasFiles(event)) event.preventDefault();
        }}
        onDrop={(event) => {
          if (!hasFiles(event)) return;
          event.preventDefault();
          endDrag();
          if (canUpload) files.addUploads(Array.from(event.dataTransfer.files));
        }}
      >
        <div className="work-head files-head">
          <PageHeader
            actions={
              !trash && (
                <>
                  <button
                    type="button"
                    className="app-button is-quiet"
                    aria-label="New folder"
                    disabled={!drive}
                    onClick={newFolder}
                  >
                    <LineIcon name="folder-new" size={18} />
                    <span>New folder</span>
                  </button>
                  <button
                    type="button"
                    className="app-button"
                    aria-label="Upload files"
                    disabled={!canUpload}
                    onClick={pickFiles}
                  >
                    <LineIcon name="upload" size={17} weight={2} />
                    <span>Upload files</span>
                  </button>
                </>
              )
            }
          >
            mDrive
          </PageHeader>
          <input
            ref={input}
            className="sr-only"
            type="file"
            tabIndex={-1}
            aria-hidden="true"
            multiple
            accept={ACCEPTED.join(",")}
            onChange={(event) => {
              files.addUploads(Array.from(event.target.files ?? []));
              event.target.value = "";
            }}
          />
          <div className="work-tools files-tools">
            <div className="work-tabs" role="group" aria-label="Show">
              {(["files", "trash"] as const).map((view) => (
                <button
                  key={view}
                  type="button"
                  aria-pressed={query.view === view}
                  onClick={() => changeView(view)}
                >
                  {view === "files" ? "Files" : "Trash"}
                  {query.view === view && (
                    <motion.span
                      layoutId="files-tab-line"
                      className="work-tab-line"
                      transition={snap(DUR.base)}
                    />
                  )}
                </button>
              ))}
            </div>
            <label className="work-find">
              <LineIcon name="search" weight={2} />
              <input
                type="search"
                aria-label="Search files and folders"
                placeholder="Search"
                value={files.search}
                onChange={(event) => {
                  closeFile();
                  files.setSearch(event.target.value);
                }}
              />
            </label>
            <span className="files-type">
              <PropertyMenu
                look="sort"
                label="File type"
                size="narrow"
                value={
                  <>
                    <b>{TYPES.find((t) => t.id === query.type)?.label}</b>
                    <LineIcon name="chevron" size={14} weight={2.2} />
                  </>
                }
              >
                {TYPES.map((t) => (
                  <MenuItem
                    key={t.id}
                    selected={t.id === query.type}
                    onClick={() => files.setQuery({ ...query, type: t.id, page: 1 })}
                  >
                    {t.label}
                  </MenuItem>
                ))}
              </PropertyMenu>
            </span>
            <span className="files-sort">
              <PropertyMenu
                look="sort"
                label="Sort by"
                size="narrow"
                value={
                  <>
                    <span className="files-sort-label" aria-hidden="true">
                      Sort by
                    </span>
                    <b>{SORTS.find((s) => s.id === query.sort)?.label}</b>
                    <LineIcon name="chevron" size={14} weight={2.2} />
                  </>
                }
              >
                {SORTS.map((s) => (
                  <MenuItem
                    key={s.id}
                    selected={s.id === query.sort}
                    onClick={() => files.setQuery({ ...query, sort: s.id, page: 1 })}
                  >
                    {s.label}
                  </MenuItem>
                ))}
              </PropertyMenu>
            </span>
            <div className="files-layout" role="group" aria-label="View">
              {(["list", "grid"] as const).map((view) => (
                <button
                  key={view}
                  type="button"
                  aria-label={view === "list" ? "List" : "Grid"}
                  aria-pressed={layout === view}
                  onClick={() => setLayout(view)}
                >
                  <LineIcon name={view} weight={view === "list" ? 2 : 1.8} />
                </button>
              ))}
            </div>
          </div>
          {trail.length > 0 && (
            <nav className="files-path" aria-label="Folder path">
              <button type="button" onClick={() => go(null)}>
                {trash ? "Trash" : "All files"}
              </button>
              {trail.map((folder, index) => (
                <span key={folder.id}>
                  <LineIcon name="forward" size={14} weight={2} />
                  {index === trail.length - 1 ? (
                    <b aria-current="page">{folder.name}</b>
                  ) : (
                    <button type="button" onClick={() => go(folder.id)}>
                      {folder.name}
                    </button>
                  )}
                </span>
              ))}
            </nav>
          )}
          {!dialog && <ErrorBanner className="mt-3" message={files.error?.message} />}
        </div>

        <div className="work-scroll" aria-busy={files.loading}>
          {drive && !drive.storage_configured && !trash && (
            <p className="work-tip">
              Uploads are off because file storage isn’t set up on this server.
            </p>
          )}
          {trash && !query.folder_id && (
            <p className="work-tip">
              Items stay here for {drive?.trash_days ?? 30} days and still use storage. Only the
              workspace owner can delete them for good.
            </p>
          )}
          {data ? (
            shown.length || data.files.length ? (
              <Directory
                layout={layout}
                teamId={teamId}
                folders={shown}
                files={data.files}
                owner={owner}
                trash={trash}
                openId={open?.id}
                onFolder={go}
                onFile={setOpen}
                onChange={change}
              />
            ) : filtered ? (
              <div className="work-none">
                <h2>No matching files</h2>
                <p>Try another name or file type.</p>
              </div>
            ) : trash ? (
              <div className="work-none">
                <h2>{query.folder_id ? "This folder is empty" : "Trash is empty"}</h2>
                {!query.folder_id && <p>Files and folders you delete show up here.</p>}
              </div>
            ) : (
              <div className="work-none">
                <h2>{query.folder_id ? "This folder is empty" : "Add your first file"}</h2>
                <p>Drop images or PDFs here. Everyone in {workspace} can open them.</p>
                {canUpload && (
                  <button type="button" className="app-button" onClick={pickFiles}>
                    <LineIcon name="upload" size={17} weight={2} />
                    Upload files
                  </button>
                )}
                <button type="button" className="app-button is-quiet" onClick={newFolder}>
                  New folder
                </button>
              </div>
            )
          ) : files.loading ? (
            <p className="work-none work-wait" role="status">
              Loading files…
            </p>
          ) : (
            <div className="work-none">
              <h2>Your files didn’t load</h2>
              <button type="button" className="app-button is-quiet" onClick={files.refresh}>
                Try again
              </button>
            </div>
          )}
          {data && pages > 1 && (
            <nav className="files-pages" aria-label="Pages">
              <button
                type="button"
                className="app-button is-quiet"
                disabled={data.page <= 1}
                onClick={() => files.setQuery({ ...query, page: data.page - 1 })}
              >
                Previous
              </button>
              <span>
                Page {data.page} of {pages}
              </span>
              <button
                type="button"
                className="app-button is-quiet"
                disabled={data.page >= pages}
                onClick={() => files.setQuery({ ...query, page: data.page + 1 })}
              >
                Next
              </button>
            </nav>
          )}
        </div>

        <footer className="work-foot">
          <span>
            {data &&
              ([
                shown.length > 0 && count(shown.length, "folder"),
                data.total > 0 && count(data.total, "file"),
              ]
                .filter(Boolean)
                .join(", ") ||
                "No files")}
          </span>
          {drive && <StorageMeter usage={drive.usage} workspace={workspace} owner={owner} />}
        </footer>

        {files.uploads.length > 0 && (
          <UploadCard
            uploads={files.uploads}
            onRetry={(upload) => void files.retry(upload)}
            onClose={files.clearUploads}
          />
        )}
        {dropping && (
          <div className="files-drop">
            <LineIcon name="upload" size={34} weight={1.6} />
            <h2>Drop to upload</h2>
            <p>
              Images and PDFs
              {drive && drive.usage.file_limit_bytes !== null
                ? `, up to ${bytesText(drive.usage.file_limit_bytes)} each`
                : ""}
            </p>
          </div>
        )}
      </section>

      <AnimatePresence>
        {file && (
          <motion.div
            key="file-panel"
            className="work-panel"
            variants={taskPanelVariants}
            initial="closed"
            animate="open"
            exit="closed"
            transition={reduced ? noMotion : snap(DUR.panel)}
          >
            <FilePanel
              file={file}
              teamId={teamId}
              workspace={workspace}
              folderName={folders.find((f) => f.id === file.folder_id)?.name ?? null}
              owner={owner}
              onFolder={() => go(file.folder_id)}
              onFull={() => setFull(true)}
              onChange={change}
              onClose={closeFile}
            />
          </motion.div>
        )}
      </AnimatePresence>
      <AnimatePresence>
        {file && full && (
          <FileViewer
            key="viewer"
            file={file}
            teamId={teamId}
            onStep={data && data.files.length > 1 ? step : undefined}
            onClose={() => setFull(false)}
          />
        )}
      </AnimatePresence>
      <AnimatePresence>
        {dialog && (
          <FileDialog
            key={`${dialog.action}-${"item" in dialog ? dialog.item.id : "new"}`}
            dialog={dialog}
            folders={folders}
            inFolder={trail.at(-1)?.name ?? null}
            trashDays={drive?.trash_days ?? 30}
            busy={files.busy}
            error={files.error?.message}
            onSubmit={(value) => submit(dialog, value)}
            onClose={() => {
              setDialog(null);
              files.clearError();
            }}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
