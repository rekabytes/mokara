"use client";
import { count } from "@mokara/shared/format";
import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { getDefaultStore } from "jotai";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { ErrorBanner } from "@/components/ErrorBanner";
import { LineIcon } from "@/components/LineIcon";
import { PageHeader } from "@/components/PageHeader";
import { ReadFailed } from "@/components/ReadFailed";
import { SidePanel } from "@/components/SidePanel";
import { TeamTile } from "@/components/TeamTile";
import { useAction } from "@/hooks/use-action";
import { useLive } from "@/hooks/use-live";
import { api, type Project } from "@/lib/api";
import { notificationSchema } from "@/lib/api-validation";
import { selectedContainerIdAtom, setContainerLogo, useContainers } from "@/lib/containers";
import { useContainerMeta } from "@/lib/meta";
import { DUR, snap } from "@/lib/motion";
import { useSession } from "@/lib/session";
import { onSse } from "@/lib/sse";
import { InviteDialog } from "./InviteDialog";
import { PeopleList } from "./PeopleList";
import { PersonPanel } from "./PersonPanel";
import { PlacesMeter } from "./PlacesMeter";
import { ProjectDialog } from "./ProjectDialog";
import { ProjectList } from "./ProjectList";
import { ProjectPanel } from "./ProjectPanel";
import { TeamMenu } from "./TeamMenu";
import { canManageProject, openTasks, places } from "./team-model";

type Tab = "people" | "projects";
type Dialog = { kind: "invite" | "new" | "leave" } | { kind: "edit" | "delete"; project: Project };

export function TeamWorkspace({ teamId }: { teamId: string }) {
  const router = useRouter();
  const session = useSession();
  const userId = session.status === "authed" ? session.user.id : "";
  const { containers, load, setSelectedId } = useContainers();
  const team = useLive(useCallback((signal) => api.getTeam(teamId, signal), [teamId]));
  const work = useLive(useCallback((signal) => readOpenTasks(teamId, signal), [teamId]));
  const meta = useContainerMeta(teamId);
  const [tab, setTab] = useState<Tab>("people");
  const [openId, setOpenId] = useState<string | null>(null);
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [now] = useState(() => Date.now());
  const { act, busy, error } = useAction();
  const { refresh } = team;
  const readable = team.data?.team.id;
  // The address decides which team this is, also after Back or a pasted link,
  // so the sidebar has to follow it.
  useEffect(() => {
    if (!readable || getDefaultStore().get(selectedContainerIdAtom) === readable) return;
    setSelectedId(readable);
  }, [readable, setSelectedId]);
  // Someone accepting is news from outside the page. Their first yes also turns
  // a workspace into a team, which the sidebar shows.
  useEffect(
    () =>
      onSse("notification", (data) => {
        const parsed = notificationSchema.safeParse(data);
        if (!parsed.success || parsed.data.type !== "invitation_accepted") return;
        refresh();
        void load();
      }),
    [refresh, load]
  );
  const close = useCallback(() => setOpenId(null), []);
  const closeDialog = () => setDialog(null);
  const show = (next: Tab, id: string | null = null) => {
    setTab(next);
    setOpenId(id);
  };

  const detail = team.data;
  const known = detail?.team ?? containers.find((row) => row.id === teamId) ?? null;
  if (!detail) {
    return (
      <div className="work-page">
        <section className="work-list" aria-label="Team">
          <div className="work-head">
            <PageHeader lead={known && <TeamTile team={known} />}>
              {known?.name ?? "Team"}
            </PageHeader>
            {team.error ? (
              <ReadFailed message={team.error.message} onRetry={team.refresh} />
            ) : (
              <p className="work-none work-wait" role="status">
                Loading your team…
              </p>
            )}
          </div>
        </section>
      </div>
    );
  }

  const { members, invitations, role } = detail;
  const solo = detail.team.kind === "workspace";
  const owner = members.find((row) => row.role === "owner");
  const live = meta.projects.filter((project) => !project.archived).length;
  const room = places(detail);
  const person = tab === "people" ? members.find((row) => row.user_id === openId) : undefined;
  const project = tab === "projects" ? meta.projects.find((row) => row.id === openId) : undefined;
  const tasks = work.data;
  const context = { teamId, teamName: detail.team.name, userId, solo, members };
  const tabs = [
    { id: "people", label: "People", total: members.length },
    { id: "projects", label: "Projects", total: live },
  ] as const;

  async function archive(row: Project) {
    const archived = !row.archived;
    const done = await act(() => api.updateProject(row.id, { archived }), {
      fallback: archived
        ? "Couldn’t archive the project. Try again."
        : "Couldn’t bring the project back. Try again.",
    });
    if (done) await meta.refresh();
  }

  async function changeLogo(file: File | null) {
    const saved = await act(
      () => (file ? api.setTeamLogo(teamId, file) : api.removeTeamLogo(teamId)),
      { fallback: "Couldn’t change the logo. Try again." }
    );
    if (!saved) return;
    setContainerLogo(saved.team);
    team.refresh();
  }

  return (
    <div className="work-page">
      <section className="work-list" aria-label="Team">
        <div className="work-head is-tight">
          <PageHeader
            lead={<TeamTile team={detail.team} />}
            actions={
              <>
                <TeamMenu
                  team={detail.team}
                  owner={role === "owner"}
                  crowded={members.length > 1}
                  onLogo={(file) => void changeLogo(file)}
                  onLeave={() => setDialog({ kind: "leave" })}
                />
                <button
                  type="button"
                  className="app-button"
                  aria-label={tab === "people" ? "Invite someone" : "New project"}
                  onClick={() => setDialog({ kind: tab === "people" ? "invite" : "new" })}
                >
                  <LineIcon name="plus" weight={2.4} />
                  <span>{tab === "people" ? "Invite" : "New project"}</span>
                </button>
              </>
            }
          >
            {detail.team.name}
          </PageHeader>
          <div className="work-tools">
            <div className="work-tabs" role="group" aria-label="Show">
              {tabs.map(({ id, label, total }) => (
                <button key={id} type="button" aria-pressed={tab === id} onClick={() => show(id)}>
                  {label}
                  <span className="team-count">{total}</span>
                  {tab === id && (
                    <motion.span
                      layoutId="team-tab-line"
                      className="work-tab-line"
                      transition={snap(DUR.base)}
                    />
                  )}
                </button>
              ))}
            </div>
          </div>
        </div>
        <div key={tab} className="work-scroll">
          <ErrorBanner className="mt-4" message={error?.message ?? team.error?.message} />
          {tab === "people" ? (
            <PeopleList
              {...context}
              invitations={invitations}
              tasks={tasks}
              now={now}
              openId={person?.user_id}
              onOpen={setOpenId}
              onInvite={() => setDialog({ kind: "invite" })}
            />
          ) : meta.error && meta.projects.length === 0 ? (
            <ReadFailed message={meta.error.message} onRetry={() => void meta.refresh()} />
          ) : meta.loading && meta.projects.length === 0 ? (
            <p className="work-none work-wait" role="status">
              Loading projects…
            </p>
          ) : (
            <ProjectList
              {...context}
              projects={meta.projects}
              openId={project?.id}
              onOpen={setOpenId}
              onNew={() => setDialog({ kind: "new" })}
            />
          )}
        </div>
        {tab === "people" && !solo && (
          <div className="work-foot">
            <span>
              {count(members.length, "person", "people")}
              {invitations.length > 0 && `, ${invitations.length} invited`}
            </span>
            {room.limit !== null && (
              <PlacesMeter places={room} owner={role === "owner" ? null : owner} />
            )}
          </div>
        )}
      </section>

      <SidePanel>
        {person ? (
          <PersonPanel
            key={person.user_id}
            {...context}
            person={person}
            tasks={tasks}
            projects={meta.projects}
            onProject={(id) => show("projects", id)}
            onClose={close}
          />
        ) : project ? (
          <ProjectPanel
            key={project.id}
            {...context}
            project={project}
            tasks={tasks}
            busy={busy}
            canManage={canManageProject(project, userId, role)}
            onEdit={() => setDialog({ kind: "edit", project })}
            onArchive={() => void archive(project)}
            onDelete={() => setDialog({ kind: "delete", project })}
            onClose={close}
          />
        ) : null}
      </SidePanel>

      <AnimatePresence>
        {dialog?.kind === "invite" && (
          <InviteDialog
            key="invite"
            detail={detail}
            onSent={() => {
              closeDialog();
              team.refresh();
            }}
            onClose={closeDialog}
          />
        )}
        {(dialog?.kind === "new" || dialog?.kind === "edit") && (
          <ProjectDialog
            key="project"
            teamId={teamId}
            teamName={detail.team.name}
            project={dialog.kind === "edit" ? dialog.project : null}
            canShare={role === "owner" && !solo}
            onSaved={async (id) => {
              await meta.refresh();
              closeDialog();
              // On a small screen the panel would cover the list it was added to.
              const roomy = window.matchMedia("(min-width: 1101px)").matches;
              show("projects", dialog.kind === "edit" || roomy ? id : null);
            }}
            onClose={closeDialog}
          />
        )}
        {dialog?.kind === "delete" && (
          <ConfirmDialog
            key="delete"
            title={`Delete ${dialog.project.name}?`}
            help={
              dialog.project.task_count
                ? `It has ${count(dialog.project.task_count, "task")}, so Mokara archives it instead. The tasks stay in it and you can bring it back.`
                : "It has no tasks. This can’t be undone."
            }
            action={dialog.project.task_count ? "Archive project" : "Delete project"}
            danger={!dialog.project.task_count}
            failed="Couldn’t delete the project. Try again."
            onConfirm={async () => {
              await api.deleteProject(dialog.project.id);
              await meta.refresh();
            }}
            onDone={closeDialog}
            onClose={closeDialog}
          />
        )}
        {dialog?.kind === "leave" && (
          <ConfirmDialog
            key="leave"
            title={`Leave ${detail.team.name}?`}
            help={
              role === "owner"
                ? "Nobody else is in it, so you won’t be able to get back to its tasks and files."
                : "You’ll lose access to its tasks, files and tickets. Someone in the team has to invite you back."
            }
            action="Leave team"
            danger
            failed="Couldn’t leave the team. Try again."
            onConfirm={async () => {
              await api.leaveTeam(teamId);
              await load();
            }}
            onDone={() => router.replace("/tasks")}
            onClose={closeDialog}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

async function readOpenTasks(teamId: string, signal: AbortSignal) {
  const lists = await Promise.all([
    api.listTeamTasks(teamId, "todo", signal),
    api.listTeamTasks(teamId, "in_progress", signal),
  ]);
  return openTasks(lists.flat());
}
