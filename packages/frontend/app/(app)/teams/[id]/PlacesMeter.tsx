"use client";
import Link from "next/link";
import { LineIcon } from "@/components/LineIcon";
import { PropertyMenu } from "@/components/PropertyMenu";
import { personName, type Member, type Places } from "./team-model";

/** "9 of 25 places used" under the people, with what counts as a place. */
export function PlacesMeter({
  places: { used, limit, shared, full },
  owner,
}: {
  places: Places;
  /** Whose plan it is. Null when it's yours. */
  owner: Member | null | undefined;
}) {
  if (limit === null) return null;
  const yours = owner === null;
  const width = `${limit ? Math.min(100, (used / limit) * 100) : 0}%`;
  const plan = yours ? "Your plan" : `${owner ? personName(owner) : "The owner"}’s plan`;
  return (
    <PropertyMenu
      look="meter"
      label="Places"
      kind="form"
      size="wide"
      value={
        <>
          <span>
            <b>{used}</b> of {limit} places used
          </span>
          <span className="app-meter" data-full={full || undefined}>
            <i style={{ width }} />
          </span>
        </>
      }
    >
      <div className="meter-sheet">
        <h3>
          {used} of {limit} places used
        </h3>
        <span className="app-meter" data-full={full || undefined} aria-hidden="true">
          <i style={{ width }} />
        </span>
        <p>
          {shared
            ? `${plan} covers ${limit} people across all ${yours ? "your" : "their"} teams. Someone in two teams counts once.`
            : `${plan} covers ${limit} people in each team.`}
        </p>
      </div>
      {yours && (
        <Link className="team-menu-link" href="/settings#plan">
          See your plan
          <LineIcon name="forward" size={14} weight={2.2} />
        </Link>
      )}
    </PropertyMenu>
  );
}
