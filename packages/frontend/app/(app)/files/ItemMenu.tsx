"use client";
import { LineIcon } from "@/components/LineIcon";
import { MenuAction, PropertyMenu } from "@/components/PropertyMenu";
import type { FileChange, FileItem } from "./file-model";

/** The "…" of a file or folder. Renders nothing when there is nothing to do. */
export function ItemMenu({
  item,
  owner,
  downloadUrl,
  onChange,
}: {
  item: FileItem;
  owner: boolean;
  downloadUrl?: string;
  onChange: (change: FileChange) => void;
}) {
  const canDelete = owner && item.trashed_at !== null;
  if (!item.can_manage && !downloadUrl && !canDelete) return null;
  const manage = item.can_manage && !item.trashed_at;
  return (
    <PropertyMenu
      look="icon"
      label={`Actions for ${item.name}`}
      kind="form"
      size="narrow"
      value={<LineIcon name="dots" size={19} weight={3} />}
    >
      {downloadUrl && (
        // The answer is an attachment, so the page stays where it is.
        <MenuAction onClick={() => window.location.assign(downloadUrl)}>
          <LineIcon name="download" />
          Download
        </MenuAction>
      )}
      {manage && (
        <>
          <MenuAction onClick={() => onChange({ action: "rename", item })}>
            <LineIcon name="pencil" />
            Rename
          </MenuAction>
          <MenuAction onClick={() => onChange({ action: "move", item })}>
            <LineIcon name="folder-move" />
            Move to folder
          </MenuAction>
          <hr />
          <MenuAction danger onClick={() => onChange({ action: "trash", item })}>
            <LineIcon name="trash" />
            Move to Trash
          </MenuAction>
        </>
      )}
      {item.trashed_at && item.can_manage && (
        <MenuAction onClick={() => onChange({ action: "restore", item })}>
          <LineIcon name="restore" />
          Restore
        </MenuAction>
      )}
      {canDelete && (
        <>
          {item.can_manage && <hr />}
          <MenuAction danger onClick={() => onChange({ action: "delete", item })}>
            <LineIcon name="trash" />
            Delete for good
          </MenuAction>
        </>
      )}
    </PropertyMenu>
  );
}
