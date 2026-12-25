import { prisma } from "../db.ts";
import { githubRepositoryLimit } from "./entitlements.ts";
import { ensureGitHubAccess } from "./github-access.ts";
import { GitHubError } from "./github.ts";
import type { Prisma } from "@mokara/db/prisma/generated/client";

export const GITHUB_USER_VERIFICATION_TTL_MS = 24 * 60 * 60 * 1000;

export function repositorySelectionError(ids: string[], limit: number): string | null {
  if (new Set(ids).size !== ids.length) return "invalid_input";
  return ids.length > limit ? "github_repository_limit" : null;
}

export async function activateGitHubRepositories(userId: string, ids: string[]) {
  const selectionError = repositorySelectionError(ids, await githubRepositoryLimit(userId));
  if (selectionError) return selectionError;
  try {
    await ensureGitHubAccess(userId);
  } catch (error) {
    if (error instanceof GitHubError) return error.code;
    throw error;
  }
  return prisma.$transaction(async (tx: Prisma.TransactionClient) => {
    // Serialize refresh/selection/disconnect for this user's connection.
    await tx.$queryRaw`SELECT id FROM users WHERE id = ${userId}::uuid FOR UPDATE`;
    // Plan changes lock the same row, so check again now that we hold it.
    const limitError = repositorySelectionError(ids, await githubRepositoryLimit(userId, tx));
    if (limitError) return limitError;
    const connection = await tx.gitHubAccountConnection.findUnique({ where: { userId } });
    if (!connection || connection.status !== "active") return "github_connection_required";
    if (Date.now() - connection.verifiedAt.getTime() > GITHUB_USER_VERIFICATION_TTL_MS)
      return "github_reauthorization_required";
    const accessible = await tx.gitHubAccountRepository.count({
      where: {
        connectionId: connection.id,
        repositoryId: { in: ids },
        repository: {
          active: true,
          installation: {
            status: "active",
            connections: { some: { connectionId: connection.id } },
          },
        },
      },
    });
    if (accessible !== ids.length) return "github_repository_forbidden";
    await tx.gitHubAccountRepository.updateMany({
      where: { connectionId: connection.id },
      data: { enabled: false },
    });
    await tx.gitHubAccountRepository.updateMany({
      where: { connectionId: connection.id, repositoryId: { in: ids } },
      data: { enabled: true, planPausedLimit: null },
    });
    // Historical links remain, but disabled repositories stop participating.
    await tx.gitHubIssueLink.updateMany({
      where: { connectionId: connection.id, repositoryId: { notIn: ids }, status: "linked" },
      data: { syncStatus: "paused", syncErrorCode: "github_repository_inactive" },
    });
    return null;
  });
}
