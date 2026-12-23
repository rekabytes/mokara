import type { FileQuery, WorkspaceFile, WorkspaceFolder } from "@/lib/api-types";
export type FileItem = {
  kind: "files" | "folders";
  id: string;
  name: string;
  /** The folder it is in, or null at the top. */
  parent: string | null;
  can_manage: boolean;
  trashed_at: string | null;
};
/** Changes that are asked about first. */
export type FileDialog =
  { action: "create" } | { action: "rename" | "move" | "trash" | "delete"; item: FileItem };
export type FileChange = FileDialog | { action: "restore"; item: FileItem };

export const ACCEPTED = ["image/png", "image/jpeg", "image/gif", "image/webp", "application/pdf"];
/** There is no small version of an image, so the list draws only light ones. */
export const THUMBNAIL_BYTES = 3 * 1024 * 1024;

export function isImage(file: Pick<WorkspaceFile, "content_type">) {
  return file.content_type.startsWith("image/");
}
/** Why a chosen file can't be uploaded, before any of it is sent. */
export function uploadProblem(file: Pick<File, "size" | "type">, limit: number | null) {
  if (file.type && !ACCEPTED.includes(file.type)) return "Only images and PDFs can be added.";
  if (limit !== null && file.size > limit)
    return `This file is ${formatBytes(file.size)}. The limit is ${formatBytes(limit)} per file.`;
  return null;
}
export function count(n: number, word: string) {
  return `${n} ${word}${n === 1 ? "" : "s"}`;
}
export function shortDate(iso: string) {
  const day = new Date(iso);
  return day.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    ...(day.getFullYear() === new Date().getFullYear() ? {} : { year: "numeric" }),
  });
}
export function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  const unit = Math.min(3, Math.floor(Math.log(bytes) / Math.log(1024)));
  return `${Number((bytes / 1024 ** unit).toFixed(unit === 1 ? 0 : 1))} ${["B", "KB", "MB", "GB"][unit]}`;
}
export function breadcrumbs(folders: WorkspaceFolder[], id: string | null) {
  const result: WorkspaceFolder[] = [],
    seen = new Set<string>();
  while (id && !seen.has(id)) {
    const folder = folders.find((f) => f.id === id);
    if (!folder) break;
    result.unshift(folder);
    seen.add(id);
    id = folder.parent_id;
  }
  return result;
}
export function visibleFolders<T extends WorkspaceFolder>(folders: T[], query: FileQuery) {
  const trash = query.view === "trash";
  if (query.type && query.type !== "all") return [];
  const result = folders.filter(
    (f) =>
      Boolean(f.trashed_at) === trash &&
      (query.q
        ? f.name.toLocaleLowerCase().includes(query.q.toLocaleLowerCase())
        : query.folder_id
          ? f.parent_id === query.folder_id
          : !f.parent_id || (trash && !folders.find((p) => p.id === f.parent_id)?.trashed_at))
  );
  return result.sort((a, b) =>
    query.sort === "newest"
      ? b.created_at.localeCompare(a.created_at)
      : query.sort === "oldest"
        ? a.created_at.localeCompare(b.created_at)
        : a.name.localeCompare(b.name)
  );
}
/** Folders in reading order, each followed by the ones inside it. */
export function folderTree(
  folders: WorkspaceFolder[],
  parent: string | null = null,
  depth = 1
): { folder: WorkspaceFolder; depth: number }[] {
  return folders
    .filter((f) => f.parent_id === parent)
    .flatMap((folder) => [{ folder, depth }, ...folderTree(folders, folder.id, depth + 1)]);
}
export function moveDestinations(
  folders: WorkspaceFolder[],
  item: Pick<FileItem, "kind" | "id"> | null
) {
  return folders.filter(
    (f) =>
      !f.trashed_at &&
      (item?.kind !== "folders" || !breadcrumbs(folders, f.id).some((p) => p.id === item.id))
  );
}
