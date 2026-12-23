# mDrive — shared workspace storage

Phase 1 adds a private file library to each workspace, available from **mDrive** in the client navigation. It shares the list-and-panel layout, menus and dialogs of the Tasks page.

## User behavior

- Create nested folders, rename and move items, and navigate using breadcrumbs.
- Upload multiple PNG, JPEG, GIF, WebP images or PDFs, with progress and individual retry. Files can be dropped anywhere on the list. A wrong type or a file over the plan's limit is refused in the browser before anything is sent; the server check stays authoritative.
- Browse in list or grid view, search throughout the current workspace, filter images/PDFs, and sort by name, size or date. File results are paginated in groups of 40; folders come first and show how many files and folders are directly inside them (`item_count` in the listing, Trash excluded).
- Open a file in the side panel to see a preview, its folder, uploader, date and size, or full size with the neighbouring files one arrow away. The list draws thumbnails for images up to 3 MB, because no smaller version is stored. PDF viewing uses the browser's native viewer; Download remains available if the browser cannot preview a PDF.
- The line under the list shows the owner's storage; it opens a breakdown of this workspace and the owner's others.
- Move items to Trash and restore within 30 days. Restoring to an unavailable parent places the item in the root. Restoring a folder restores only its own trash batch; independently trashed children stay in Trash.
- Upload queues belong to the current workspace page. Switching workspace or leaving the page cancels unfinished uploads; confirmed uploads remain available. Selecting files again creates a new upload; Retry retains the original upload identifier and destination.

## Sharing and storage

Every current workspace member can browse, upload, preview and download. Members can rename, move, trash and restore their own items; the owner can manage all items. A member cannot trash or restore a folder containing other members' items. Permanent deletion is restricted to the workspace owner and requires an item to be in Trash. Uploaded files belong to the workspace and remain when the uploader leaves; names are retained as snapshots if that user's account is removed.

Files, existing task/comment attachments, logos, Trash, upload reservations and pending object cleanup use the workspace owner's **one account-wide storage allowance**. Joining a workspace does not charge the member's account. Existing plan limits remain authoritative in `plans.ts`; creating more workspaces does not add storage. Over-quota accounts can still download, restore and remove existing files.

Images attached directly to tasks or comments have a fixed 3 MB per-file cap across all plans. PDF attachments and all mDrive uploads retain the workspace owner’s package-based per-file limit. Existing larger attachments are retained and remain downloadable.

### Image upload protection

New task/comment attachments accept PNG, JPEG, GIF, WebP and PDF signatures;
workspace logos accept only those four raster image formats. The backend checks
the supplied MIME type against the detected signature, infers generic or missing
types for logos/attachments, and stores the canonical detected type. New SVG,
HTML, unsupported formats and mismatched types are rejected before object writes.
The frontend pickers advertise the supported formats; server checks remain
authoritative. Image and package size limits and owner storage accounting stay
unchanged, including the 3 MB cap for inferred task/comment images.

Logo reads also classify the stored bytes instead of trusting saved MIME labels,
and use `nosniff` plus a restrictive sandbox policy. Existing unsupported logos
are blocked from inline serving and must be replaced with a supported raster
image; their stored objects/metadata are not deleted by this change. Legacy
attachments remain downloadable with forced attachment disposition, `nosniff`
and a sandbox policy. mDrive retains its existing format and package-limit rules,
using the shared signature classifier.

Signature checks classify file types; they do not fully decode/re-encode images
or provide malware scanning. These protections combine format allowlisting,
content classification, safe response types/headers and existing access checks.
See [OWASP file upload guidance](https://cheatsheetseries.owasp.org/cheatsheets/File_Upload_Cheat_Sheet.html).
No migration, new bucket, dependency or environment setting is needed. Deploy
the updated backend and frontend. `test:uploads` covers rejection before storage,
canonical MIME, legacy reads, shared quotas and mDrive limits and runs in CI.

### Upload request limits

The frontend proxy forwards request bodies as streams instead of buffering a full
upload before the backend can authenticate it. Backend uploads authenticate and
check workspace access first, then resolve the workspace owner's per-file limit
before reading multipart data. Task, comment, logo and mDrive uploads share one
reader that counts actual streamed bytes before multipart parsing, with 64 KiB
for framing in addition to the file limit. A valid oversized Content-Length can
reject early; missing or misleading lengths never bypass the actual-byte check.
The proxy owns transfer framing, so browser length headers are not forwarded.

The reader requires one non-empty file, rejects duplicate/additional file parts,
limits non-file multipart overhead, and returns the existing error envelope for
oversized, malformed or aborted uploads. Overflows cancel the incoming reader;
storage writes and mDrive reservations begin only after parsing succeeds. Proxy
cancellation continues to use the browser request's abort signal.

The 3 MB task/comment image cap is still checked after type classification; PDFs,
logos and mDrive retain owner package limits. The intended self-hosted unlimited
file policy remains unchanged (its multipart framing allowance is still bounded).
This is bounded parsing for hosted plans, not resumable/direct-to-object-storage
uploading or constant-memory file processing: accepted files still occupy server
memory. Deployment ingress must permit the package file size plus framing, and
should apply its own connection/time/concurrency controls. No new environment
setting or migration is required. `test:uploads` and frontend regression tests
cover the streamed proxy, actual-byte limits, authorization ordering and aborts.

Folders have a limit of 1,000 per workspace and 20 nesting levels. File formats are checked against actual signatures as well as MIME declarations; HTML and SVG are excluded. This is format validation, not a malware scanner or a guarantee about document contents.

## Architecture and reliability

- `frontend/app/(app)/files/` owns the page, directory, dialogs, preview, upload controller and pure folder helpers. Existing Jotai session/workspace selection is reused; ephemeral page state stays local.
- `frontend/lib/api.ts` shares its XHR upload transport with attachments. Responses cross the existing runtime schemas and unified error path. Obsolete directory reads and uploads are cancelled; a failed navigation does not display a previous folder's files under the new breadcrumb.
- `backend/routes/files.ts` checks membership on reads and again inside writes. Folder/file identifiers are scoped by workspace; composite database keys also reject cross-workspace folder references.
- Uploads reserve charged bytes under the owner's row lock, perform object-store I/O outside the transaction, and recheck membership, destination and current owner quotas before committing. A stable upload UUID plus content hash permits safe manual retry after a lost successful response. A pending upload returns a conflict until completion/cleanup.
- `backend/lib/file-cleanup.ts` runs within the existing backend process. It expires Trash periodically and drains durable object-deletion jobs. Jobs are claimed under the same owner lock, retried after failure and stopped during backend termination. Metadata deletion and cleanup enqueueing are atomic. Storage is released only after object deletion succeeds.
- Abandoned upload reservations expire after 15 minutes. Ordinary failures make cleanup immediately eligible; failed deletions retry after five minutes. A process crash leaves durable work for another running backend instance.
- Preview/download responses are private and uncached, with MIME/nosniff headers and single byte-range support. Only the authenticated same-origin preview path permits framing; other pages keep their frame restrictions. Public bucket links are never returned.

Uploads currently use the existing multipart proxy/backend buffering model. Deployment request-size limits, memory and timeouts must support the offered per-file sizes; this release does not add resumable or direct-to-bucket uploads. HTTP cancellation and durable cleanup reduce orphan risk but are not an exactly-once object-store guarantee. Backups and object-store lifecycle policies remain operational responsibilities.

## Deployment and verification

Apply migration `20261014090000_workspace_files` before the updated backend starts, and regenerate Prisma through the existing deployment pipeline. It creates folders, files and durable cleanup tables without modifying existing attachments. Deploy backend and frontend together for the new API/page. Existing `S3_*` settings and bucket permissions are reused; no new environment keys, public bucket access or separate worker service are required.

Validation includes isolated Hono authorization/upload/cleanup tests, API contract/upload transport/folder-view tests, fresh-checkout TypeScript, lint/architecture/format checks and an isolated chronological migration check. Sample-data layout previews cover 320, 390, 768, 1280, 1440, 1600 and 1920 pixels. These do not establish live backend or object-store acceptance.

Owner acceptance: create nested folders, upload several images/PDFs, navigate/search/filter/sort, preview/download on desktop and mobile, retry a failed upload, switch workspace during an upload, verify a second member's permissions, restore nested Trash and check shared owner usage across workspaces. Check private PDF rendering through the actual deployed proxy and object storage, including a larger document.

Phase 2 remains separate: attaching an existing library file to a task, version history, public sharing, folder-specific permissions, document editing are not part of Phase 1. mDrive MCP reading and uploads are covered by the separate [MCP extension](mcp-mdrive.md).
