"use client";
import { PropertyMenu } from "@/components/PropertyMenu";
import type { FileList } from "@/lib/api-types";
import { formatBytes } from "./file-model";

/** "3.4 GB of 10 GB used" at the bottom of the list. Opens the breakdown: the
 * allowance is the workspace owner's, shared by all their workspaces. */
export function StorageMeter({
  usage,
  workspace,
  owner,
}: {
  usage: FileList["usage"];
  workspace: string;
  owner: boolean;
}) {
  const { account_used_bytes: used, account_limit_bytes: limit, file_limit_bytes: each } = usage;
  const here = Math.min(used, usage.workspace_used_bytes);
  const width = (bytes: number) => `${limit ? Math.min(100, (bytes / limit) * 100) : 0}%`;
  const total = limit === null ? "used" : `of ${formatBytes(limit)} used`;
  return (
    <PropertyMenu
      look="meter"
      label="Storage"
      kind="form"
      size="wide"
      value={
        <>
          <span>
            <b>{formatBytes(used)}</b> {total}
          </span>
          {limit !== null && (
            <span className="app-meter" data-full={used > limit * 0.95 || undefined}>
              <i style={{ width: width(used) }} />
            </span>
          )}
        </>
      }
    >
      <div className="meter-sheet">
        <h3>
          {formatBytes(used)} {total}
        </h3>
        {limit !== null && (
          <span className="app-meter" aria-hidden="true">
            <i style={{ width: width(here) }} />
            <i style={{ width: width(used - here) }} />
          </span>
        )}
        <dl>
          <dt>
            <i />
            {workspace}
          </dt>
          <dd>{formatBytes(here)}</dd>
          <dt>
            <i />
            {owner ? "Your other workspaces" : "The owner’s other workspaces"}
          </dt>
          <dd>{formatBytes(used - here)}</dd>
        </dl>
        <p>
          Storage belongs to the workspace owner and is shared by all their workspaces.
          {each !== null && ` Each file can be up to ${formatBytes(each)}.`}
        </p>
      </div>
    </PropertyMenu>
  );
}
