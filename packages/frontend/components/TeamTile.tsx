"use client";
import { useAtomValue } from "jotai";
import { api } from "@/lib/api";
import { logoVersionsAtom } from "@/lib/containers";

/** A workspace's logo, or its first letter. Not a next/image: the file comes
 * from storage at run time, behind the session cookie. */
export function TeamTile({
  team,
  className = "team-tile",
}: {
  team: { id: string; name: string; has_logo: boolean } | null;
  className?: string;
}) {
  const versions = useAtomValue(logoVersionsAtom);
  if (team?.has_logo)
    return <img src={api.teamLogoUrl(team.id, versions[team.id])} alt="" className={className} />;
  return (
    <span className={className} aria-hidden="true">
      {team?.name.trim().slice(0, 1).toUpperCase()}
    </span>
  );
}
