"use client";
import { useRef } from "react";
import { LineIcon } from "@/components/LineIcon";
import { MenuAction, PropertyMenu } from "@/components/PropertyMenu";
import type { Team } from "@/lib/api";

/** Logo and leaving. A solo member of a private workspace gets only the logo. */
export function TeamMenu({
  team,
  owner,
  crowded,
  onLogo,
  onLeave,
}: {
  team: Team;
  owner: boolean;
  /** Someone besides the owner is in it. */
  crowded: boolean;
  /** Null takes the logo away. */
  onLogo: (file: File | null) => void;
  onLeave: () => void;
}) {
  const file = useRef<HTMLInputElement>(null);
  const solo = team.kind === "workspace";
  if (solo && !owner) return null;
  return (
    <>
      <PropertyMenu
        look="icon"
        kind="form"
        label="Team actions"
        value={<LineIcon name="dots" size={19} weight={2.6} />}
      >
        {owner && (
          <MenuAction onClick={() => file.current?.click()}>
            <LineIcon name="picture" />
            {team.has_logo ? "Change logo" : "Add a logo"}
          </MenuAction>
        )}
        {owner && team.has_logo && (
          <MenuAction onClick={() => onLogo(null)}>
            <LineIcon name="close" />
            Remove logo
          </MenuAction>
        )}
        {!solo && (
          <>
            {owner && <hr />}
            {owner && crowded ? (
              <p className="team-why">
                You own this team, so you can only leave when nobody else is in it.
              </p>
            ) : (
              <MenuAction danger onClick={onLeave}>
                <LineIcon name="leave" />
                Leave team
              </MenuAction>
            )}
          </>
        )}
      </PropertyMenu>
      <input
        ref={file}
        type="file"
        hidden
        aria-label="Logo picture"
        accept="image/png,image/jpeg,image/gif,image/webp"
        onChange={(event) => {
          const picked = event.target.files?.[0];
          event.target.value = "";
          if (picked) onLogo(picked);
        }}
      />
    </>
  );
}
