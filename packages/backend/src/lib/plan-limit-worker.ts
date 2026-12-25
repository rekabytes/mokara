import { prisma } from "../db.ts";
import { isHosted } from "../env.ts";
import { log } from "./logger.ts";
import { applyGitHubPlanLimit, applySupportPlanLimit } from "./plan-enforcement.ts";

// Plan changes apply limits right away. This catches the ones that didn't
// finish: a restart mid-change, a database error, or a plan edited by hand.

const FIRST_CHECK_MS = 60_000;
const CHECK_EVERY_MS = 60 * 60_000;
const BATCH = 50;

/**
 * Check every account that has something a plan can pause. Both functions lock
 * the account and change nothing when it is already right, so several servers
 * can run this at once.
 */
export async function checkPlanLimits(stopped: () => boolean = () => false): Promise<void> {
  if (!isHosted) return;
  const pausable = { OR: [{ enabled: true }, { planPausedLimit: { not: null } }] };
  let after: string | undefined;
  let failed = 0;
  while (!stopped()) {
    const accounts = await prisma.user.findMany({
      where: {
        ...(after ? { id: { gt: after } } : {}),
        OR: [
          { githubConnection: { repositories: { some: pausable } } },
          { ownedTeams: { some: { supportSites: { some: pausable } } } },
        ],
      },
      orderBy: { id: "asc" },
      take: BATCH,
      select: { id: true },
    });
    for (const { id } of accounts) {
      if (stopped()) break;
      // Separate, so a problem with one never holds back the other.
      for (const apply of [applyGitHubPlanLimit, applySupportPlanLimit]) {
        try {
          await apply(id);
        } catch (error) {
          failed++;
          log.error("Plan limit check failed for one account", error);
        }
      }
    }
    after = accounts.at(-1)?.id;
    if (accounts.length < BATCH) break;
  }
  if (failed) log.warn(`Plan limit check: ${failed} will be tried again next time`);
}

export function startPlanLimitWorker(): () => Promise<void> {
  let stopped = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let running = Promise.resolve();
  const schedule = (delay: number) => {
    timer = setTimeout(() => {
      running = tick();
    }, delay);
    timer.unref();
  };
  const tick = async () => {
    try {
      await checkPlanLimits(() => stopped);
    } catch (error) {
      log.error("Plan limit check is temporarily unavailable", error);
    }
    if (!stopped) schedule(CHECK_EVERY_MS);
  };
  if (isHosted) schedule(FIRST_CHECK_MS);
  return async () => {
    stopped = true;
    if (timer) clearTimeout(timer);
    await running;
  };
}
