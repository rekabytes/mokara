import { count, shortDay } from "@mokara/shared/format";
import { Avatar } from "@/components/Avatar";
import { LineIcon } from "@/components/LineIcon";
import type { Task, TeamDetail } from "@/lib/api";
import { lateCount, personName, type Member } from "./team-model";

export function PeopleList({
  members,
  invitations,
  tasks,
  userId,
  solo,
  now,
  openId,
  onOpen,
  onInvite,
}: {
  members: Member[];
  invitations: TeamDetail["invitations"];
  tasks: Task[] | null;
  userId: string;
  solo: boolean;
  now: number;
  openId?: string;
  onOpen: (id: string) => void;
  onInvite: () => void;
}) {
  return (
    <>
      <ul className="work-rows team-people">
        {members.map((member) => (
          <li key={member.user_id}>
            <button
              type="button"
              className="work-row"
              data-open={member.user_id === openId || undefined}
              onClick={() => onOpen(member.user_id)}
            >
              <Avatar name={personName(member)} size="large" />
              <span className="work-row-name">
                <b>
                  {personName(member)}
                  {member.user_id === userId && " (you)"}
                </b>
                <small>@{member.username}</small>
              </span>
              <span className="work-row-note">
                {tasks && <Load tasks={tasks.filter((t) => t.assignee?.id === member.user_id)} />}
              </span>
              <span className="work-row-note team-role">
                {member.role === "owner" ? "Owner" : "Member"}
              </span>
              <span className="work-row-note is-end team-joined">
                <span className="sr-only">Joined </span>
                {shortDay(member.joined_at, now)}
              </span>
            </button>
          </li>
        ))}
      </ul>
      {invitations.length > 0 && (
        <>
          <h2 className="team-group">
            Invited <span>{invitations.length}</span>
          </h2>
          <ul className="work-rows team-invited">
            {invitations.map((invitation) => (
              <li key={invitation.id}>
                <div className="work-row" data-quiet>
                  <span className="app-avatar is-large is-empty" aria-hidden="true">
                    {invitation.invitee_username.slice(0, 1).toUpperCase()}
                  </span>
                  <span className="work-row-name">
                    <b>@{invitation.invitee_username}</b>
                    {invitation.inviter_name && <small>Invited by {invitation.inviter_name}</small>}
                  </span>
                  <span className="work-row-note">
                    Can accept until {shortDay(invitation.expires_at, now)}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
      {solo && invitations.length === 0 && (
        <section className="team-start">
          <h2>Work on this with someone</h2>
          <p>
            When they accept, this workspace becomes a team. They’ll see everything in it, and you
            stay the owner.
          </p>
          <button type="button" className="app-button" onClick={onInvite}>
            <LineIcon name="plus" weight={2.4} />
            Invite someone
          </button>
        </section>
      )}
    </>
  );
}

function Load({ tasks }: { tasks: Task[] }) {
  const late = lateCount(tasks);
  if (!tasks.length) return "Nothing open";
  return (
    <>
      {count(tasks.length, "open task")}
      {late > 0 && (
        <>
          , <span className="is-late">{late} late</span>
        </>
      )}
    </>
  );
}
