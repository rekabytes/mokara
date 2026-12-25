import { test, mock } from "node:test";
import assert from "node:assert/strict";
mock.module("../src/db.ts", { namedExports: { prisma: {} } });
mock.module("../src/env.ts", { namedExports: { isHosted: false, env: {} } });
const { joinDenial, limitsOfUser, teamCountDenial, memberLimitForOwner, githubRepositoryLimit } =
  await import("../src/lib/entitlements.ts");
mock.module("../src/lib/github-sync.ts", {
  namedExports: { enqueueGitHubTaskSync: async () => {} },
});
const { applyGitHubPlanLimit, applyPlanChange, applySupportPlanLimit } =
  await import("../src/lib/plan-enforcement.ts");
const { checkPlanLimits, startPlanLimitWorker } = await import("../src/lib/plan-limit-worker.ts");
test("self-hosted never pauses anything and never reads the database for it", async () => {
  // `prisma` is empty here, so any query would throw.
  await applyGitHubPlanLimit("owner");
  await applySupportPlanLimit("owner");
  await applyPlanChange("owner");
  await checkPlanLimits();
  await startPlanLimitWorker()();
});
test("self-hosted joins, people and workspace capacity remain unlimited without quota DB queries", async () => {
  assert.equal(await joinDenial({}, "workspace", "invitee"), null);
  assert.equal(await teamCountDenial("owner"), null);
  assert.equal((await limitsOfUser("owner")).members, Infinity);
  assert.equal((await limitsOfUser("owner")).teams, Infinity);
  assert.equal(await githubRepositoryLimit("owner"), Infinity);
  assert.equal(memberLimitForOwner({ plan: "ultra", planOverride: null }), null);
});
