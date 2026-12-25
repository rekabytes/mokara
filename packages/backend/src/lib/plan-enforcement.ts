import { prisma } from "../db.ts";
import { isHosted } from "../env.ts";
import { githubRepositoryLimit } from "./entitlements.ts";
import { enqueueGitHubTaskSync } from "./github-sync.ts";
import { log } from "./logger.ts";

// Uploads, joins and new workspaces are checked when someone tries them. An
// active repository keeps running after a downgrade, so it has to be paused.
//
// `plan_paused_limit` holds the limit that paused something. It comes back only
// when the limit is HIGHER than that. Switching one off to choose another never
// brings a paused one back by surprise, and running this twice changes nothing.

type Pausable = { id: string; planPausedLimit: number | null; enabled: boolean };

/** Decide what to pause and restore. `rows` are in the order they should be kept. */
export function planPauses(rows: Pausable[], limit: number) {
  const on = rows.filter((row) => row.enabled);
  const waiting = rows.filter(
    (row) => !row.enabled && row.planPausedLimit !== null && row.planPausedLimit < limit
  );
  const room = Math.max(0, limit - on.length);
  return {
    pause: on.slice(limit).map((row) => row.id),
    restore: waiting.slice(0, room).map((row) => row.id),
    // Still over the higher limit: wait for one above it.
    wait: waiting.slice(room).map((row) => row.id),
  };
}

/** Bring one person's active repositories in line with their plan. */
export async function applyGitHubPlanLimit(userId: string): Promise<void> {
  if (!isHosted) return;
  await prisma.$transaction(
    async (tx) => {
      // The same lock as selecting, refreshing and disconnecting.
      await tx.$queryRaw`SELECT id FROM users WHERE id = ${userId}::uuid FOR UPDATE`;
      const connection = await tx.gitHubAccountConnection.findUnique({
        where: { userId },
        select: { id: true },
      });
      if (!connection) return;
      const connectionId = connection.id;
      const limit = await githubRepositoryLimit(userId, tx);
      const repositories = await tx.gitHubAccountRepository.findMany({
        where: { connectionId, OR: [{ enabled: true }, { planPausedLimit: { not: null } }] },
        select: {
          repositoryId: true,
          enabled: true,
          planPausedLimit: true,
          repository: { select: { active: true, installation: { select: { status: true } } } },
        },
      });
      const synced = await tx.gitHubIssueLink.groupBy({
        by: ["repositoryId"],
        where: { connectionId },
        _max: { lastSyncedAt: true },
      });
      const lastSync = new Map(
        synced.map((row) => [row.repositoryId, row._max.lastSyncedAt?.getTime() ?? 0])
      );
      // Reachable first, then most recently synced, then by id so ties never move.
      const rows = repositories
        .map((row) => ({
          id: row.repositoryId,
          enabled: row.enabled,
          planPausedLimit: row.planPausedLimit,
          reachable: row.repository.active && row.repository.installation.status === "active",
          syncedAt: lastSync.get(row.repositoryId) ?? 0,
        }))
        .sort(
          (a, b) =>
            Number(b.reachable) - Number(a.reachable) ||
            b.syncedAt - a.syncedAt ||
            a.id.localeCompare(b.id)
        );
      const { pause, restore, wait } = planPauses(rows, limit);
      if (pause.length) {
        await tx.gitHubAccountRepository.updateMany({
          where: { connectionId, repositoryId: { in: pause } },
          data: { enabled: false, planPausedLimit: limit },
        });
        await tx.gitHubIssueLink.updateMany({
          where: { connectionId, repositoryId: { in: pause }, status: "linked" },
          data: {
            syncStatus: "paused",
            syncErrorCode: "github_repository_inactive",
            syncRevision: { increment: 1 },
          },
        });
      }
      if (wait.length)
        await tx.gitHubAccountRepository.updateMany({
          where: { connectionId, repositoryId: { in: wait } },
          data: { planPausedLimit: limit },
        });
      if (restore.length) {
        await tx.gitHubAccountRepository.updateMany({
          where: { connectionId, repositoryId: { in: restore } },
          data: { enabled: true, planPausedLimit: null },
        });
        const links = await tx.gitHubIssueLink.findMany({
          where: {
            connectionId,
            repositoryId: { in: restore },
            status: "linked",
            syncStatus: "paused",
          },
          select: { taskId: true },
        });
        for (const link of links) await enqueueGitHubTaskSync(tx, link.taskId, false);
      }
    },
    { isolationLevel: "ReadCommitted", timeout: 30_000 }
  );
}

/** For callers whose own change is already saved: a failure here must not undo it. */
export async function applyGitHubPlanLimitSafely(userId: string): Promise<void> {
  try {
    await applyGitHubPlanLimit(userId);
  } catch (error) {
    log.error("Plan limits: GitHub repositories not updated", error);
  }
}

/** After an owner's plan changes. Their members' GitHub limits can change too. */
export async function applyPlanChange(ownerId: string): Promise<void> {
  if (!isHosted) return;
  try {
    const people = await prisma.user.findMany({
      where: {
        githubConnection: { isNot: null },
        OR: [{ id: ownerId }, { memberships: { some: { team: { ownerId } } } }],
      },
      select: { id: true },
    });
    for (const person of people) await applyGitHubPlanLimitSafely(person.id);
  } catch (error) {
    log.error("Plan limits: plan change not applied", error);
  }
}
