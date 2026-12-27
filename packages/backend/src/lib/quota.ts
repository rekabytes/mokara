import type { PlanLimits } from "@mokara/shared/plans";
import { bytesText } from "@mokara/shared/format";
import type { ErrorCode } from "@mokara/shared/errors";
import { prisma } from "../db.ts";
import { isHosted } from "../env.ts";
import { effectivePlan, limitsFor, UNLIMITED } from "./plans.ts";
import type { Prisma } from "@mokara/db/prisma/generated/client";

type Client = Prisma.TransactionClient;
export type StorageAccount = { ownerId: string; limits: PlanLimits };
export type StorageDenial = { status: 404 | 400 | 409; error: ErrorCode; message: string };

/** Workspace usage is still useful for support; it is not a separate allowance. */
export async function usedBytes(teamId: string): Promise<number> {
  const [files, team, library, pending, screenshots] = await Promise.all([
    prisma.attachment.aggregate({ where: { teamId }, _sum: { sizeBytes: true } }),
    prisma.team.findUnique({ where: { id: teamId }, select: { logoBytes: true } }),
    prisma.workspaceFile.aggregate({ where: { teamId }, _sum: { sizeBytes: true } }),
    prisma.fileObjectDeletion.aggregate({ where: { teamId }, _sum: { sizeBytes: true } }),
    prisma.uatStepResult.aggregate({ where: { teamId }, _sum: { screenshotBytes: true } }),
  ]);
  return (
    (files._sum.sizeBytes ?? 0) +
    (team?.logoBytes ?? 0) +
    (library._sum.sizeBytes ?? 0) +
    (pending._sum.sizeBytes ?? 0) +
    (screenshots._sum.screenshotBytes ?? 0)
  );
}

/** `usedBytes` for a page of workspaces, with one query per kind of file. */
export async function usedBytesByTeam(
  teams: { id: string; logoBytes: number | null }[]
): Promise<Map<string, number>> {
  const bytes = new Map(teams.map((team) => [team.id, team.logoBytes ?? 0]));
  if (teams.length === 0) return bytes;
  const where = { teamId: { in: teams.map((team) => team.id) } };
  const [files, library, pending, screenshots] = await Promise.all([
    prisma.attachment.groupBy({ by: ["teamId"], where, _sum: { sizeBytes: true } }),
    prisma.workspaceFile.groupBy({ by: ["teamId"], where, _sum: { sizeBytes: true } }),
    prisma.fileObjectDeletion.groupBy({ by: ["teamId"], where, _sum: { sizeBytes: true } }),
    prisma.uatStepResult.groupBy({ by: ["teamId"], where, _sum: { screenshotBytes: true } }),
  ]);
  const add = (teamId: string, size: number | null) =>
    bytes.set(teamId, (bytes.get(teamId) ?? 0) + (size ?? 0));
  for (const row of [...files, ...library, ...pending]) add(row.teamId, row._sum.sizeBytes);
  for (const row of screenshots) add(row.teamId, row._sum.screenshotBytes);
  return bytes;
}

/** All uploads and logos in the owner's personal AND team workspaces share one pool.
 * Membership and uploader identity never move bytes to another account. */
export function usedBytesOfOwner(ownerId: string, client: Client = prisma): Promise<number> {
  return usedBytesOf({ ownerId }, client);
}

/** Everything stored on this instance, for the admin overview. */
export function usedBytesOfEveryone(): Promise<number> {
  return usedBytesOf({}, prisma);
}

async function usedBytesOf(owner: { ownerId?: string }, client: Client): Promise<number> {
  const [files, logos, library, pending, screenshots] = await Promise.all([
    client.attachment.aggregate({ where: { team: owner }, _sum: { sizeBytes: true } }),
    client.team.aggregate({ where: owner, _sum: { logoBytes: true } }),
    client.workspaceFile.aggregate({ where: { team: owner }, _sum: { sizeBytes: true } }),
    client.fileObjectDeletion.aggregate({ where: owner, _sum: { sizeBytes: true } }),
    client.uatStepResult.aggregate({
      where: { team: owner },
      _sum: { screenshotBytes: true },
    }),
  ]);
  return (
    (files._sum.sizeBytes ?? 0) +
    (logos._sum.logoBytes ?? 0) +
    (library._sum.sizeBytes ?? 0) +
    (pending._sum.sizeBytes ?? 0) +
    (screenshots._sum.screenshotBytes ?? 0)
  );
}

export async function storageAccountForTeam(
  teamId: string,
  client: Client = prisma
): Promise<StorageAccount | null> {
  const team = await client.team.findUnique({
    where: { id: teamId },
    select: {
      ownerId: true,
      owner: { select: { plan: true, planOverride: true, graceUntil: true } },
    },
  });
  if (!team) return null;
  return {
    ownerId: team.ownerId,
    limits: isHosted ? limitsFor(effectivePlan(team.owner)) : UNLIMITED,
  };
}

export async function storageUploadDenial(
  account: StorageAccount,
  size: number,
  replacedBytes = 0,
  client: Client = prisma
): Promise<StorageDenial | null> {
  if (size > account.limits.maxFileBytes) {
    return {
      status: 400,
      error: "file_too_large",
      message: `That file is too large — ${bytesText(account.limits.maxFileBytes)} maximum per file on this plan.`,
    };
  }
  if (!Number.isFinite(account.limits.storageBytes)) return null;
  const used = await usedBytesOfOwner(account.ownerId, client);
  if (used - replacedBytes + size > account.limits.storageBytes) {
    return {
      status: 409,
      error: "quota_exceeded",
      message: `The workspace owner's account has reached its ${bytesText(account.limits.storageBytes)} storage limit, shared across all owned workspaces.`,
    };
  }
  return null;
}

/** Serialize final quota checks and metadata writes across every workspace owned
 * by this account. Object-store I/O stays outside this short transaction.
 * READ COMMITTED observes the previous upload after acquiring the owner lock. */
export async function withStorageAccount<T>(
  teamId: string,
  operation: (client: Client, account: StorageAccount) => Promise<T>
): Promise<T | StorageDenial> {
  return prisma.$transaction(
    async (client) => {
      const before = await storageAccountForTeam(teamId, client);
      if (!before) return { status: 404, error: "not_found", message: "Team not found." };
      await client.$queryRaw`SELECT id FROM users WHERE id = ${before.ownerId}::uuid FOR UPDATE`;
      // Reload after waiting: plan updates also lock this user row.
      const account = await storageAccountForTeam(teamId, client);
      if (!account) return { status: 404, error: "not_found", message: "Team not found." };
      return operation(client, account);
    },
    { isolationLevel: "ReadCommitted" }
  );
}
