"use client";
import { TEXT } from "@mokara/shared/limits";
import { useState } from "react";
import Link from "next/link";
import { AppDialog } from "@/components/AppDialog";
import { ErrorBanner } from "@/components/ErrorBanner";
import { useAction } from "@/hooks/use-action";
import { api, type TeamDetail } from "@/lib/api";
import { personName, places } from "./team-model";

export function InviteDialog({
  detail,
  onSent,
  onClose,
}: {
  detail: TeamDetail;
  onSent: () => void;
  onClose: () => void;
}) {
  const { team, members, invitations, role } = detail;
  const room = places(detail);
  const owner = role === "owner";
  const leader = members.find((member) => member.role === "owner");
  const [username, setUsername] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  // Someone who is already in another of the owner's teams takes no new place.
  const [anyway, setAnyway] = useState(false);
  const { act, busy, error } = useAction();

  async function submit() {
    const wrong =
      username.length < 3
        ? "Enter their full username."
        : members.some((member) => member.username === username)
          ? `@${username} is already here.`
          : invitations.some((invitation) => invitation.invitee_username === username)
            ? `@${username} already has an invitation.`
            : null;
    setProblem(wrong);
    if (wrong) return;
    const sent = await act(() => api.inviteToTeam(team.id, { username }), {
      fallback: "Couldn’t send the invitation. Try again.",
    });
    if (sent) onSent();
  }

  if (room.full && !anyway) {
    const whose = owner ? "Your plan" : `${leader ? personName(leader) : "The owner"}’s plan`;
    return (
      <AppDialog
        title="Every place is taken"
        help={`${whose} covers ${room.limit} people${room.shared ? "" : " in each team"}. ${
          owner
            ? "Choose a bigger plan, or free a place when someone leaves."
            : "Ask them to change the plan first."
        }`}
        onSubmit={onClose}
        onClose={onClose}
        footer={
          <>
            <button className="app-button is-quiet">Close</button>
            {owner && (
              <Link className="app-button" href="/settings#plan">
                See your plan
              </Link>
            )}
          </>
        }
      >
        {room.shared && (
          <p className="app-dialog-field">
            Someone who’s already in another of {owner ? "your" : "their"} teams doesn’t need a new
            place.{" "}
            <button type="button" className="team-link" onClick={() => setAnyway(true)}>
              Invite them
            </button>
          </p>
        )}
      </AppDialog>
    );
  }
  return (
    <AppDialog
      title={team.kind === "workspace" ? "Invite someone" : `Invite to ${team.name}`}
      help={
        team.kind === "workspace"
          ? "They’ll see everything in this workspace once they accept, and it becomes a team."
          : "They get a notification in Mokara and join when they accept."
      }
      busy={busy}
      onSubmit={() => void submit()}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="app-button is-quiet" disabled={busy} onClick={onClose}>
            Cancel
          </button>
          <button className="app-button" disabled={busy}>
            {busy ? "Sending…" : "Send invitation"}
          </button>
        </>
      }
    >
      <label className="app-dialog-field">
        Their username
        <span className="app-at">
          @
          <input
            data-autofocus
            maxLength={TEXT.username}
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            placeholder="username"
            disabled={busy}
            value={username}
            onChange={(event) =>
              setUsername(event.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ""))
            }
          />
        </span>
        <small>They need a Mokara account first. Their username is in their Settings.</small>
      </label>
      <ErrorBanner className="mt-4" message={problem ?? error?.message} />
    </AppDialog>
  );
}
