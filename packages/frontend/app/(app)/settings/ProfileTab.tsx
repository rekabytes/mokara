"use client";
import { monthYear } from "@mokara/shared/format";
import { TEXT } from "@mokara/shared/limits";
import { useState, type FormEvent } from "react";
import Link from "next/link";
import { Avatar } from "@/components/Avatar";
import { ErrorBanner } from "@/components/ErrorBanner";
import { TeamTile } from "@/components/TeamTile";
import { useAction } from "@/hooks/use-action";
import { api, type TeamWithRole } from "@/lib/api";
import { useContainers } from "@/lib/containers";
import { setSessionUser, useSession } from "@/lib/session";
import { Section } from "./Section";
import { shownName } from "./settings-model";
import { UsernameClaim } from "./UsernameClaim";

export function ProfileTab({ contactEmail }: { contactEmail: string | null }) {
  const session = useSession();
  const user = session.status === "authed" ? session.user : null;
  const { containers, setSelectedId } = useContainers();
  const { act, busy, error } = useAction();
  // Null until something is typed, so a change made elsewhere still shows.
  const [draft, setDraft] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const typed = draft ?? user?.display_name ?? "";
  const name = shownName(user && { ...user, display_name: typed });
  const changed = draft !== null && draft.trim() !== (user?.display_name ?? "");

  async function save(event: FormEvent) {
    event.preventDefault();
    const display_name = typed.trim() || null;
    const result = await act(() => api.updateMe({ display_name }), {
      fallback: "Couldn’t save your name. Try again.",
    });
    if (!result) return;
    setSessionUser(result.user);
    setDraft(null);
    setSaved(true);
  }

  return (
    <>
      <Section title="Your profile" help="Your name shows next to your comments, tasks and files.">
        <div className="settings-who">
          <Avatar name={name} size="hero" />
          <div>
            <b>{name}</b>
            <span>
              @{user?.username}
              {user && `, here since ${monthYear(user.created_at)}`}
            </span>
          </div>
        </div>
        <form className="settings-line" onSubmit={save}>
          <label className="app-dialog-field">
            Name
            <input
              maxLength={TEXT.displayName}
              autoComplete="name"
              placeholder={user?.username}
              disabled={busy}
              value={typed}
              onChange={(event) => {
                setDraft(event.target.value);
                setSaved(false);
              }}
            />
          </label>
          <button className="app-button" disabled={busy || !changed}>
            <span role="status">{busy ? "Saving…" : saved ? "Saved" : "Save"}</span>
          </button>
        </form>
        <ErrorBanner className="mt-4" message={error?.message} />
        <div className="settings-sample">
          <p>Your comments look like this</p>
          <div>
            <Avatar name={name} />
            <p>
              <b>{name}</b>
              <small>Just now</small>
              <br />
              Buttons and inputs are done. Cards are next.
            </p>
          </div>
        </div>
      </Section>
      {user && !user.username_claimed && <UsernameClaim temporary={user.username} />}
      <Section title="Your workspaces">
        <ul className="work-rows settings-teams">
          {containers.map((team) => (
            <li key={team.id}>
              <div className="work-row">
                <TeamTile team={team} />
                <span className="work-row-name">
                  <b>{team.name}</b>
                  <small>{membership(team)}</small>
                </span>
                <Link
                  className="app-button is-quiet"
                  href={`/teams/${team.id}`}
                  aria-label={`Open ${team.name}`}
                  onClick={() => setSelectedId(team.id)}
                >
                  Open
                </Link>
              </div>
            </li>
          ))}
        </ul>
      </Section>
      <Section title="Delete your account">
        <p className="settings-note">
          {contactEmail
            ? "Write to us and we’ll delete it. If you own a team, we’ll help you hand it over first."
            : "Ask the person who runs this server to delete it."}
        </p>
        {contactEmail && (
          <a
            className="app-button is-quiet settings-danger"
            href={`mailto:${contactEmail}?subject=${encodeURIComponent("Delete my account")}`}
          >
            Email us
          </a>
        )}
      </Section>
    </>
  );
}

function membership({ kind, role, member_count }: TeamWithRole) {
  if (kind === "workspace") return "Only you";
  const people = `${member_count} ${member_count === 1 ? "person" : "people"}`;
  return `${role === "owner" ? "You own it" : "Member"}, ${people}`;
}
