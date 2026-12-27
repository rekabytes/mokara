"use client";
import { isImage } from "@mokara/shared/options";
import { bytesText, count, shortDay } from "@mokara/shared/format";
import Image from "next/image";
import type { ReactNode } from "react";
import { Avatar } from "@/components/Avatar";
import { api } from "@/lib/api";
import type { ListedFolder, WorkspaceFile } from "@/lib/api-types";
import { THUMBNAIL_BYTES, type FileChange } from "./file-model";
import { FolderMark, ImageMark, PageArt, PdfMark } from "./file-icons";
import { ItemMenu } from "./ItemMenu";

// Folders and files as rows or as a grid. A whole row opens its item: the name
// is the real button, and its click reaches the row like any other.

type Props = {
  teamId: string;
  folders: ListedFolder[];
  files: WorkspaceFile[];
  owner: boolean;
  trash: boolean;
  openId?: string;
  onFolder: (id: string) => void;
  onFile: (file: WorkspaceFile) => void;
  onChange: (change: FileChange) => void;
};

export function Directory({ layout, ...props }: Props & { layout: "list" | "grid" }) {
  return layout === "list" ? <Rows {...props} /> : <Grid {...props} />;
}

const inside = (folder: ListedFolder) =>
  folder.item_count ? count(folder.item_count, "item") : "Empty";
const when = (item: { created_at: string; trashed_at: string | null }) =>
  shortDay(item.trashed_at ?? item.created_at);

function FolderMenu({
  folder,
  ...props
}: Pick<Props, "owner" | "onChange"> & { folder: ListedFolder }) {
  return (
    <Still>
      <ItemMenu item={{ ...folder, kind: "folders", parent: folder.parent_id }} {...props} />
    </Still>
  );
}
function FileMenu({
  file,
  teamId,
  ...props
}: Pick<Props, "owner" | "onChange" | "teamId"> & { file: WorkspaceFile }) {
  return (
    <Still>
      <ItemMenu
        item={{ ...file, kind: "files", parent: file.folder_id }}
        downloadUrl={
          file.trashed_at ? undefined : api.workspaceFileUrl(teamId, file.id, "download")
        }
        {...props}
      />
    </Still>
  );
}
/** Pressing the menu must not open the row it sits in. */
function Still({ children }: { children: ReactNode }) {
  return (
    <span className="file-menu" onClick={(event) => event.stopPropagation()}>
      {children}
    </span>
  );
}
function Name({ name, note, disabled }: { name: string; note: string; disabled?: boolean }) {
  return (
    <span className="file-name">
      <button type="button" disabled={disabled} title={name}>
        {name}
      </button>
      <small>{note}</small>
    </span>
  );
}
function Person({ name }: { name: string }) {
  return (
    <span className="file-person" title={name}>
      <Avatar name={name} />
      <span>{name}</span>
    </span>
  );
}

function Rows({ teamId, folders, files, owner, trash, openId, onFolder, onFile, onChange }: Props) {
  return (
    <>
      <div className="file-labels" aria-hidden="true">
        <span />
        <span>Name</span>
        <span>Added by</span>
        <span>Size</span>
        <span>{trash ? "Deleted" : "Added"}</span>
        <span />
      </div>
      <ul>
        {folders.map((folder) => (
          <li key={folder.id} className="file-row" onClick={() => onFolder(folder.id)}>
            <span className="file-thumb">
              <FolderMark />
            </span>
            <Name name={folder.name} note={trash ? `Deleted ${when(folder)}` : inside(folder)} />
            <Person name={folder.creator_name} />
            <span className="file-size">{!trash && inside(folder)}</span>
            <span className="file-date">{when(folder)}</span>
            <FolderMenu folder={folder} owner={owner} onChange={onChange} />
          </li>
        ))}
        {files.map((file) => (
          <li
            key={file.id}
            className="file-row"
            data-still={trash || undefined}
            data-selected={file.id === openId || undefined}
            onClick={trash ? undefined : () => onFile(file)}
          >
            <Thumb teamId={teamId} file={file} />
            <Name
              name={file.name}
              note={
                trash ? `Deleted ${when(file)}` : `${bytesText(file.size_bytes)}, ${when(file)}`
              }
              disabled={trash}
            />
            <Person name={file.uploader_name} />
            <span className="file-size">{bytesText(file.size_bytes)}</span>
            <span className="file-date">{when(file)}</span>
            <FileMenu file={file} teamId={teamId} owner={owner} onChange={onChange} />
          </li>
        ))}
      </ul>
    </>
  );
}

function Thumb({ teamId, file }: { teamId: string; file: WorkspaceFile }) {
  if (!isImage(file))
    return (
      <span className="file-thumb">
        <PdfMark />
      </span>
    );
  // Trashed files have no preview address.
  if (file.trashed_at || file.size_bytes > THUMBNAIL_BYTES)
    return (
      <span className="file-thumb is-plain">
        <ImageMark />
      </span>
    );
  return (
    <span className="file-thumb is-image">
      <Image
        unoptimized
        width={84}
        height={84}
        src={api.workspaceFileUrl(teamId, file.id, "preview")}
        alt=""
        loading="lazy"
      />
    </span>
  );
}

function Grid({ teamId, folders, files, owner, trash, openId, onFolder, onFile, onChange }: Props) {
  return (
    <>
      {folders.length > 0 && (
        <>
          <h2 className="file-heading">Folders</h2>
          <ul className="folder-tiles">
            {folders.map((folder) => (
              <li key={folder.id} onClick={() => onFolder(folder.id)}>
                <FolderMark />
                <Name
                  name={folder.name}
                  note={trash ? `Deleted ${when(folder)}` : inside(folder)}
                />
                <FolderMenu folder={folder} owner={owner} onChange={onChange} />
              </li>
            ))}
          </ul>
        </>
      )}
      {files.length > 0 && (
        <>
          <h2 className="file-heading">Files</h2>
          <ul className="file-tiles">
            {files.map((file) => (
              <li
                key={file.id}
                data-still={trash || undefined}
                data-selected={file.id === openId || undefined}
                onClick={trash ? undefined : () => onFile(file)}
              >
                <span className="file-picture">
                  {!isImage(file) ? (
                    <PageArt />
                  ) : trash ? (
                    <ImageMark />
                  ) : (
                    <Image
                      unoptimized
                      width={1200}
                      height={900}
                      src={api.workspaceFileUrl(teamId, file.id, "preview")}
                      alt=""
                      loading="lazy"
                    />
                  )}
                </span>
                <div>
                  <Name
                    name={file.name}
                    note={
                      trash
                        ? `Deleted ${when(file)}`
                        : `${bytesText(file.size_bytes)}, ${when(file)}`
                    }
                    disabled={trash}
                  />
                  <FileMenu file={file} teamId={teamId} owner={owner} onChange={onChange} />
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}
