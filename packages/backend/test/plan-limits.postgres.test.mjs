import assert from "node:assert/strict";
import { mock, test } from "node:test";
import { generateKeyPairSync, randomUUID } from "node:crypto";

// Pausing and restoring depends on row locks and real queries, so this runs
// against an isolated PostgreSQL database. No GitHub or Stripe traffic.
const url = process.env.PLAN_LIMITS_TEST_DATABASE_URL;
if (!url) {
  test("plan limits need an isolated PLAN_LIMITS_TEST_DATABASE_URL", { skip: true }, () => {});
} else {
  if (!/_qa$/.test(new URL(url).pathname)) throw Error("Use an isolated _qa database");
  Object.assign(process.env, {
    DATABASE_URL: url,
    ENV: "development",
    DEPLOY_MODE: "hosted",
    STRIPE_SECRET_KEY: "sk_test_unused",
    STRIPE_WEBHOOK_SECRET: "whsec_unused",
    GITHUB_APP_ID: "1",
    GITHUB_APP_SLUG: "test-app",
    GITHUB_APP_CLIENT_ID: "test-client",
    GITHUB_APP_CLIENT_SECRET: "test-client-secret",
    GITHUB_TOKEN_ENCRYPTION_KEY: Buffer.alloc(32, 7).toString("base64"),
    GITHUB_APP_PRIVATE_KEY_BASE64: Buffer.from(
      generateKeyPairSync("rsa", { modulusLength: 2048 }).privateKey.export({
        type: "pkcs8",
        format: "pem",
      })
    ).toString("base64"),
    GITHUB_CALLBACK_URL: "http://localhost:4701/api/integrations/github/callback",
    GITHUB_WEBHOOK_SECRET: "test-webhook-secret-at-least-32-characters",
  });
  mock.module("../src/lib/github-access.ts", {
    namedExports: {
      ensureGitHubAccess: async () => {},
      refreshDueGitHubConnections: async () => {},
    },
  });
  const { prisma: db } = await import("../src/db.ts");
  const { startCheckout, stripeClient } = await import("../src/lib/billing.ts");
  const { githubConfigured } = await import("../src/env.ts");
  const { applyGitHubPlanLimit, applyPlanChange } = await import("../src/lib/plan-enforcement.ts");
  const { checkPlanLimits } = await import("../src/lib/plan-limit-worker.ts");
  const { activateGitHubRepositories } = await import("../src/lib/github-repositories.ts");

  const users = [];
  const installations = [];
  const bigId = () => BigInt(Math.floor(Math.random() * 1e15));
  async function person(plan = "free") {
    const id = randomUUID();
    await db.user.create({ data: { id, username: `t-${id}`, passwordHash: "unused", plan } });
    users.push(id);
    return id;
  }
  async function workspace(ownerId, ...memberIds) {
    const id = randomUUID();
    await db.team.create({
      data: {
        id,
        name: "Test",
        slug: id,
        ownerId,
        members: {
          create: [
            { userId: ownerId, role: "owner" },
            ...memberIds.map((userId) => ({ userId, role: "member" })),
          ],
        },
      },
    });
    return id;
  }
  /** `count` active repositories with a linked issue each. The last synced most recently. */
  async function connect(userId, teamId, count) {
    const now = new Date();
    const installation = await db.gitHubInstallation.create({
      data: {
        githubInstallationId: bigId(),
        accountId: bigId(),
        accountLogin: "test",
        accountType: "User",
        lastVerifiedAt: now,
      },
    });
    installations.push(installation.id);
    const connection = await db.gitHubAccountConnection.create({
      data: {
        userId,
        githubUserId: bigId(),
        githubLogin: "test",
        verifiedAt: now,
        installations: { create: { installationId: installation.id, verifiedAt: now } },
      },
    });
    const ids = [];
    for (let n = 0; n < count; n++) {
      const repository = await db.gitHubRepository.create({
        data: {
          installationId: installation.id,
          githubRepositoryId: bigId(),
          ownerLogin: "test",
          name: `r${n}`,
          fullName: `test/r${n}`,
          lastVerifiedAt: now,
          connections: { create: { connectionId: connection.id, verifiedAt: now, enabled: true } },
        },
      });
      ids.push(repository.id);
      await db.task.create({
        data: {
          title: `Task ${n}`,
          teamId,
          creatorId: userId,
          githubIssueLink: {
            create: {
              repositoryId: repository.id,
              connectionId: connection.id,
              createdByUserId: userId,
              repositoryFullName: repository.fullName,
              issueNumber: n + 1,
              status: "linked",
              syncStatus: "synced",
              lastSyncedAt: new Date(now.getTime() + n * 1000),
            },
          },
        },
      });
    }
    return ids;
  }
  const setPlan = (id, plan) => db.user.update({ where: { id }, data: { plan } });
  const rows = (userId) =>
    db.gitHubAccountRepository.findMany({
      where: { connection: { userId } },
      orderBy: { repositoryId: "asc" },
    });
  const active = async (userId) =>
    (await rows(userId)).filter((row) => row.enabled).map((row) => row.repositoryId);
  const same = (actual, expected) => assert.deepEqual([...actual].sort(), [...expected].sort());
  const links = (ids) =>
    db.gitHubIssueLink.findMany({
      where: { repositoryId: { in: ids } },
      orderBy: { id: "asc" },
      select: { id: true, status: true, syncStatus: true, syncErrorCode: true, syncRevision: true },
    });

  test("plan limits on PostgreSQL", async (t) => {
    assert.equal(githubConfigured, true);
    try {
      await t.test("Pro to Starter keeps 3, and upgrading brings all 10 back", async () => {
        const user = await person("pro");
        const repos = await connect(user, await workspace(user), 10);
        await applyPlanChange(user);
        same(await active(user), repos);

        await setPlan(user, "starter");
        await applyPlanChange(user);
        same(await active(user), repos.slice(7));
        const paused = await links(repos.slice(0, 7));
        assert.equal(paused.length, 7);
        for (const link of paused) {
          assert.equal(link.status, "linked");
          assert.equal(link.syncStatus, "paused");
          assert.equal(link.syncErrorCode, "github_repository_inactive");
        }
        assert.ok((await links(repos.slice(7))).every((link) => link.syncStatus === "synced"));

        // A second run changes nothing.
        const before = [await rows(user), await links(repos)];
        await applyPlanChange(user);
        assert.deepEqual([await rows(user), await links(repos)], before);

        await setPlan(user, "pro");
        await applyPlanChange(user);
        same(await active(user), repos);
        assert.ok((await rows(user)).every((row) => row.planPausedLimit === null));
        const resumed = await links(repos.slice(0, 7));
        assert.ok(resumed.every((link) => link.syncStatus === "pending" && !link.syncErrorCode));
        const jobs = await db.gitHubSyncJob.findMany({ where: { kind: "task" } });
        const tasks = await db.gitHubIssueLink.findMany({
          where: { repositoryId: { in: repos.slice(0, 7) } },
          select: { taskId: true },
        });
        for (const { taskId } of tasks)
          assert.equal(jobs.filter((job) => job.payload.taskId === taskId).length, 1);
      });

      await t.test(
        "the background check pauses extras once a failed payment's 7 days end",
        async () => {
          const user = await person("pro");
          const repos = await connect(user, await workspace(user), 5);
          const grace = (ms) =>
            db.user.update({
              where: { id: user },
              data: { graceUntil: ms === null ? null : new Date(Date.now() + ms) },
            });
          await grace(60_000);
          await checkPlanLimits();
          same(await active(user), repos);
          await grace(-1);
          await checkPlanLimits();
          same(await active(user), repos.slice(2));
          await grace(null);
          await applyPlanChange(user);
          same(await active(user), repos);
        }
      );

      await t.test("people can choose others, and what they switch off stays off", async () => {
        const user = await person("pro");
        const repos = await connect(user, await workspace(user), 5);
        await setPlan(user, "free");
        await applyPlanChange(user);
        same(await active(user), repos.slice(2));
        assert.equal(await activateGitHubRepositories(user, repos), "github_repository_limit");
        // Use a paused one in place of repos[4].
        const chosen = [repos[0], repos[2], repos[3]];
        assert.equal(await activateGitHubRepositories(user, chosen), null);
        await applyPlanChange(user);
        same(await active(user), chosen);
        await setPlan(user, "pro");
        await applyPlanChange(user);
        same(await active(user), repos.slice(0, 4));
      });

      await t.test("switching one off under the same plan does not restore another", async () => {
        const user = await person("free");
        const repos = await connect(user, await workspace(user), 4);
        await applyGitHubPlanLimit(user);
        assert.equal(await activateGitHubRepositories(user, repos.slice(1, 3)), null);
        await applyGitHubPlanLimit(user);
        same(await active(user), repos.slice(1, 3));
      });

      await t.test("ties resolve the same way", async () => {
        const user = await person("free");
        const repos = await connect(user, await workspace(user), 5);
        await db.gitHubIssueLink.updateMany({
          where: { repositoryId: { in: repos } },
          data: { lastSyncedAt: null },
        });
        await applyGitHubPlanLimit(user);
        same(await active(user), [...repos].sort().slice(0, 3));
      });

      await t.test("an owner's plan reaches members, and leaving lowers the limit", async () => {
        const owner = await person("pro");
        const member = await person("free");
        const team = await workspace(owner, member);
        const repos = await connect(member, team, 6);
        await applyGitHubPlanLimit(member);
        same(await active(member), repos);
        await setPlan(owner, "free");
        await applyPlanChange(owner);
        same(await active(member), repos.slice(3));
        await setPlan(owner, "pro");
        await applyPlanChange(owner);
        same(await active(member), repos);
        await db.teamMember.delete({ where: { teamId_userId: { teamId: team, userId: member } } });
        await applyGitHubPlanLimit(member);
        same(await active(member), repos.slice(3));
      });

      await t.test("support websites pause and return across an owner's workspaces", async () => {
        const owner = await person("pro");
        const teams = [await workspace(owner), await workspace(owner)];
        const sites = [];
        for (let n = 0; n < 3; n++) {
          const site = await db.supportSite.create({
            data: {
              teamId: teams[n % 2],
              name: `Site ${n}`,
              origins: ["https://example.test"],
              createdAt: new Date(Date.now() + n * 1000),
            },
          });
          sites.push(site.id);
        }
        const read = () =>
          db.supportSite.findMany({
            where: { id: { in: sites } },
            orderBy: { createdAt: "asc" },
          });
        const on = async () => (await read()).map((site) => site.enabled);
        const change = async (plan) => {
          await setPlan(owner, plan);
          await applyPlanChange(owner);
        };
        await applyPlanChange(owner);
        assert.deepEqual(await on(), [true, true, true]);
        await change("starter");
        assert.deepEqual(await on(), [true, false, false]);
        const before = await read();
        await applyPlanChange(owner);
        assert.deepEqual(await read(), before);
        await change("free");
        assert.deepEqual(await on(), [false, false, false]);
        // Back on Starter the oldest returns; the others wait for a higher plan.
        await change("starter");
        assert.deepEqual(await on(), [true, false, false]);
        // The owner switches the first off and uses the second instead.
        await db.supportSite.update({ where: { id: sites[0] }, data: { enabled: false } });
        await db.supportSite.update({
          where: { id: sites[1] },
          data: { enabled: true, planPausedLimit: null },
        });
        await applyPlanChange(owner);
        assert.deepEqual(await on(), [false, true, false]);
        await change("pro");
        assert.deepEqual(await on(), [false, true, true]);
      });

      await t.test(
        "the background check fixes missed changes despite a failing account",
        async () => {
          const missedDowngrade = await person("free");
          const extra = await connect(missedDowngrade, await workspace(missedDowngrade), 5);
          const missedUpgrade = await person("free");
          const waiting = await connect(missedUpgrade, await workspace(missedUpgrade), 5);
          await applyPlanChange(missedUpgrade);
          await setPlan(missedUpgrade, "pro");
          const siteOwner = await person("free");
          const site = await db.supportSite.create({
            data: {
              teamId: await workspace(siteOwner),
              name: "Site",
              origins: ["https://example.test"],
            },
          });
          // The database refuses this account's changes.
          const failing = await person("free");
          const stuck = await connect(failing, await workspace(failing), 4);
          const { connectionId } = (await rows(failing))[0];
          await db.$executeRawUnsafe(`CREATE FUNCTION plan_limit_test_fail() RETURNS trigger
          LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'test failure'; END $$`);
          await db.$executeRawUnsafe(`CREATE TRIGGER plan_limit_test_fail BEFORE UPDATE
          ON github_account_repositories FOR EACH ROW
          WHEN (OLD.connection_id = '${connectionId}') EXECUTE FUNCTION plan_limit_test_fail()`);
          try {
            // Stopping first does nothing, so a shutdown is never held up.
            await checkPlanLimits(() => true);
            same(await active(missedDowngrade), extra);
            // Two servers at once.
            await Promise.all([checkPlanLimits(), checkPlanLimits()]);
            same(await active(missedDowngrade), extra.slice(2));
            same(await active(missedUpgrade), waiting);
            assert.equal(
              (await db.supportSite.findUniqueOrThrow({ where: { id: site.id } })).enabled,
              false
            );
            same(await active(failing), stuck);
          } finally {
            await db.$executeRawUnsafe("DROP FUNCTION plan_limit_test_fail() CASCADE");
          }
          // Once the problem is gone, the next check catches up.
          await checkPlanLimits();
          same(await active(failing), stuck.slice(1));
        }
      );

      await t.test("two servers applying the same downgrade agree", async () => {
        const user = await person("free");
        const repos = await connect(user, await workspace(user), 8);
        await Promise.all([1, 2, 3].map(() => applyGitHubPlanLimit(user)));
        same(await active(user), repos.slice(5));
        assert.ok((await links(repos.slice(0, 5))).every((link) => link.syncRevision === 1));
      });

      await t.test("many clicks on Upgrade at once open one checkout", async () => {
        const buyer = await person("free");
        const teamId = await workspace(buyer);
        const stripe = stripeClient();
        const customer = `cus_${buyer}`;
        let customers = 0;
        let opened = 0;
        let answer;
        const waiting = new Promise((resolve) => (answer = resolve));
        stripe.customers.create = async () => ({ id: `${customer}${customers++ || ""}` });
        stripe.checkout.sessions.list = async () => ({ data: [], has_more: false });
        // The first click stays inside Stripe until the others have been answered.
        stripe.subscriptions.list = async () => {
          await waiting;
          return { data: [], has_more: false };
        };
        stripe.checkout.sessions.create = async () => {
          opened++;
          return { url: "https://checkout.invalid/session" };
        };
        const click = () =>
          startCheckout({
            userId: buyer,
            teamId,
            interval: "monthly",
            priceId: "price_test",
            origin: "https://app.invalid",
          });
        // More clicks than there are database connections.
        const clicks = Array.from({ length: 15 }, click);
        let answered = 0;
        await new Promise((resolve) => {
          for (const one of clicks) void one.finally(() => ++answered === 14 && resolve());
        });
        answer();
        const urls = await Promise.all(clicks);
        assert.equal(urls.filter(Boolean).length, 1);
        assert.deepEqual([customers, opened], [1, 1]);
        const saved = await db.user.findUniqueOrThrow({ where: { id: buyer } });
        assert.equal(saved.stripeCustomerId, customer);
        // The lock ends with the click, so the next one works.
        assert.ok(await click());
      });
      await t.test("only a first monthly plan starts with a free month", async () => {
        const buyer = await person("free");
        const teamId = await workspace(buyer);
        const stripe = stripeClient();
        let past = [];
        let days;
        stripe.customers.create = async () => ({ id: `cus_${buyer}` });
        stripe.checkout.sessions.list = async () => ({ data: [], has_more: false });
        stripe.subscriptions.list = async () => ({ data: past, has_more: false });
        stripe.checkout.sessions.create = async (page) => {
          days = page.subscription_data.trial_period_days;
          return { url: "https://checkout.invalid/session" };
        };
        const daysFree = async (interval) => {
          days = "not opened";
          const origin = "https://app.invalid";
          await startCheckout({ userId: buyer, teamId, interval, priceId: "price_test", origin });
          return days;
        };
        assert.equal(await daysFree("monthly"), 30);
        assert.equal(await daysFree("yearly"), undefined);
        past = [
          {
            id: "sub_old",
            status: "canceled",
            metadata: { user_id: buyer },
            items: { data: [{ price: { id: "price_x", lookup_key: "starter_monthly" } }] },
          },
        ];
        assert.equal(await daysFree("monthly"), undefined);
        assert.equal(await daysFree("yearly"), undefined);
      });
    } finally {
      await db.team.deleteMany({ where: { ownerId: { in: users } } });
      await db.user.deleteMany({ where: { id: { in: users } } });
      await db.gitHubInstallation.deleteMany({ where: { id: { in: installations } } });
      await db.$disconnect();
    }
  });
}
