import { test, beforeEach, mock } from "node:test";
import assert from "node:assert/strict";
Object.assign(process.env, {
  ENV: "development",
  DEPLOY_MODE: "hosted",
  DATABASE_URL: "postgresql://test:test@invalid/billing_test",
  STRIPE_SECRET_KEY: "sk_test_isolated_fake_key",
  STRIPE_WEBHOOK_SECRET: "whsec_isolated_fake_secret",
  STRIPE_PRICE_STARTER: "price_starter_monthly",
  STRIPE_PRICE_STARTER_YEARLY: "price_starter_yearly",
  STRIPE_PRICE_PRO_MONTHLY: "price_pro_monthly",
  // Left empty on purpose: one missing price must not affect the others.
  STRIPE_PRICE_PRO_YEARLY: "",
});
let state;
const USER = "00000000-0000-4000-8000-000000000001";
const db = {
  user: {
    findUnique: async () => state.user,
    findFirst: async () => state.user,
    // Who a plan change reaches: see lib/plan-enforcement.ts.
    findMany: async () => {
      state.planChanges++;
      return [];
    },
    update: async ({ data }) => {
      Object.assign(state.user, data);
      return state.user;
    },
    updateMany: async ({ where, data }) => {
      if (
        !state.user.billingInvoiceObservedAt ||
        state.user.billingInvoiceObservedAt < where.OR[1].billingInvoiceObservedAt.lt
      )
        Object.assign(state.user, data);
      return { count: 1 };
    },
  },
  billingReconciliationEvent: {
    create: async ({ data }) => {
      state.events.push(data);
      return data;
    },
  },
  $queryRaw: async (parts, key) => {
    assert.match(parts.join("?"), /pg_try_advisory_xact_lock/);
    state.calls.push(`lock ${key}`);
    return [{ locked: !state.busy }];
  },
  $transaction: async (work) => {
    const snapshot = structuredClone(state);
    try {
      return await work(db);
    } catch (error) {
      state = snapshot;
      throw error;
    }
  },
};
globalThis.__prisma = db;
const {
  stripeClient,
  syncBillingForUser,
  applySubscriptionById,
  handleStripeEvent,
  priceIdFor,
  purchaseOptions,
} = await import("../src/lib/billing.ts");
const { checkoutConfigured } = await import("../src/env.ts");
const { effectivePlan } = await import("../src/lib/plans.ts");
const { default: Stripe } = await import("stripe");
const { Hono } = await import("hono");
const { Prisma } = await import("@mokara/db/prisma/generated/client");
const { billingRoutes } = await import("../src/routes/billing.ts");
const app = new Hono();
app.use("*", async (c, next) => {
  c.set("userId", USER);
  await next();
});
app.route("/", billingRoutes);
const client = stripeClient();
function subscription(status = "active", lookupKey = "starter_monthly", interval = "month") {
  return {
    id: "sub_isolated",
    created: 10,
    status,
    customer: "cus_isolated",
    metadata: { user_id: USER },
    cancel_at_period_end: false,
    cancel_at: null,
    items: {
      data: [
        {
          id: "si_isolated",
          quantity: 1,
          current_period_end: 1900000000,
          price: { lookup_key: lookupKey, recurring: { interval } },
        },
      ],
    },
  };
}
beforeEach(() => {
  state = {
    user: {
      id: USER,
      plan: "free",
      planOverride: "pro",
      stripeCustomerId: "cus_isolated",
      billingVerifiedAt: null,
      billingInvoiceObservedAt: null,
    },
    events: [],
    calls: [],
    planChanges: 0,
  };
  client.subscriptions.retrieve = async () => subscription();
  // By default the customer's only subscription is the one a test retrieves.
  client.subscriptions.list = async () => ({
    data: [await client.subscriptions.retrieve()],
    has_more: false,
  });
  client.invoices.list = async () => ({ data: [], has_more: false });
});
test("verified subscription is separate from grants and records successful reconciliation", async () => {
  await syncBillingForUser(USER);
  assert.equal(state.user.plan, "starter");
  assert.equal(state.user.planOverride, null);
  assert.equal(state.user.billingStatus, "active");
  assert.ok(state.user.billingVerifiedAt instanceof Date);
  assert.equal(state.events[0].source, "user_sync");
  assert.equal(state.events[0].outcome, "verified");
});
test("plan limits are applied when the plan changes, not on every sync", async () => {
  await syncBillingForUser(USER);
  assert.equal(state.planChanges, 1);
  await syncBillingForUser(USER);
  assert.equal(state.planChanges, 1);
  client.subscriptions.list = async () => ({ data: [subscription("canceled")], has_more: false });
  await syncBillingForUser(USER);
  assert.equal(state.planChanges, 2);
});
test("subscription verification includes later pages", async () => {
  let calls = 0;
  client.subscriptions.list = async ({ starting_after }) => {
    calls++;
    return starting_after
      ? { data: [subscription()], has_more: false }
      : { data: [{ ...subscription("canceled"), id: "sub_old" }], has_more: true };
  };
  await syncBillingForUser(USER);
  assert.equal(calls, 2);
  assert.equal(state.user.billingStatus, "active");
  assert.equal(state.user.plan, "starter");
});

test("empty subscriptions verify none without revoking a comp", async () => {
  client.subscriptions.list = async () => ({ data: [], has_more: false });
  await syncBillingForUser(USER);
  assert.equal(state.user.billingStatus, "none");
  assert.equal(state.user.planOverride, "pro");
  assert.equal(state.user.plan, "free");
});
test("failure keeps the last verified observation and persists only classified errors", async () => {
  const verified = new Date(10000);
  state.user.billingVerifiedAt = verified;
  client.subscriptions.list = async () => {
    throw new Error("private provider response sk_secret_do_not_store");
  };
  await assert.rejects(syncBillingForUser(USER));
  assert.equal(state.user.billingVerifiedAt, verified);
  assert.equal(state.user.planOverride, "pro");
  assert.equal(state.user.billingErrorCode, "billing_reconciliation_failed");
  assert.equal(state.events[0].outcome, "failed");
  assert.equal(JSON.stringify(state.events).includes("sk_secret"), false);
});
test("retrieval failure before user resolution is visible as an unassigned webhook failure", async () => {
  client.subscriptions.retrieve = async () => {
    throw new Error("private failure");
  };
  await assert.rejects(applySubscriptionById("sub_isolated"));
  assert.equal(state.events[0].userId, null);
  assert.equal(state.events[0].source, "webhook");
});
test("scheduled and completed cancellation report provider state, not a guessed free plan", async () => {
  client.subscriptions.retrieve = async () => ({
    ...subscription(),
    cancel_at_period_end: true,
    cancel_at: 1900000000,
  });
  await applySubscriptionById("sub_isolated");
  assert.equal(state.user.billingCancelAtPeriodEnd, true);
  assert.equal(state.user.billingCancelAt.getTime(), 1900000000000);
  client.subscriptions.list = async () => ({ data: [subscription("canceled")], has_more: false });
  await syncBillingForUser(USER);
  assert.equal(state.user.billingStatus, "canceled");
  assert.equal(state.user.plan, "free");
});
test("unmapped active price leaves comp intact and exposes a configuration warning", async () => {
  client.subscriptions.list = async () => ({
    data: [subscription("active", "other_product")],
    has_more: false,
  });
  await syncBillingForUser(USER);
  assert.equal(state.user.planOverride, "pro");
  assert.equal(state.user.billingStatus, "active");
  assert.equal(state.user.billingErrorCode, "billing_unmapped_price");
  assert.equal(state.events[0].outcome, "failed");
});
test("invoice observations reject delayed notifications and show payment recovery", async () => {
  const invoice = { parent: { subscription_details: { subscription: "sub_isolated" } } };
  await handleStripeEvent({
    type: "invoice.payment_failed",
    created: 200,
    data: { object: invoice },
  });
  assert.equal(state.user.billingInvoiceStatus, "payment_failed");
  await handleStripeEvent({ type: "invoice.paid", created: 100, data: { object: invoice } });
  assert.equal(state.user.billingInvoiceStatus, "payment_failed");
  await handleStripeEvent({ type: "invoice.paid", created: 300, data: { object: invoice } });
  assert.equal(state.user.billingInvoiceStatus, "paid");
});
test("checkout reconciliation attributes webhook source; no customer makes no invented verification", async () => {
  await handleStripeEvent({
    type: "checkout.session.completed",
    data: { object: { client_reference_id: USER } },
  });
  assert.equal(state.events[0].source, "webhook");
  state.user.stripeCustomerId = null;
  state.events = [];
  await syncBillingForUser(USER);
  assert.equal(state.events.length, 0);
});

test("legacy subscription renewals preserve the policy while a new purchase adopts shared limits", async () => {
  state.user.plan = "starter";
  state.user.peoplePolicy = "legacy";
  state.user.planOverride = null;
  await applySubscriptionById("sub_isolated");
  assert.equal(state.user.peoplePolicy, "legacy");
  const purchased = subscription();
  purchased.metadata.people_policy = "account";
  client.subscriptions.retrieve = async () => purchased;
  await applySubscriptionById("sub_isolated");
  assert.equal(state.user.peoplePolicy, "account");
  client.subscriptions.retrieve = async () => subscription("canceled");
  await applySubscriptionById("sub_isolated");
  assert.equal(state.user.peoplePolicy, "account", "canceling never restores legacy allowances");
});
test("an existing free account purchasing a new subscription adopts the shared policy", async () => {
  state.user.plan = "free";
  state.user.peoplePolicy = "legacy";
  const purchased = subscription();
  purchased.metadata.people_policy = "account";
  client.subscriptions.retrieve = async () => purchased;
  await applySubscriptionById("sub_isolated");
  assert.equal(state.user.peoplePolicy, "account");
});

test("legacy payment recovery after a free fallback does not count as a new purchase", async () => {
  state.user.plan = "free";
  state.user.peoplePolicy = "legacy";
  await applySubscriptionById("sub_isolated");
  assert.equal(state.user.peoplePolicy, "legacy");
});
test("changing a legacy paid tier adopts the shared policy", async () => {
  state.user.plan = "pro";
  state.user.peoplePolicy = "legacy";
  await applySubscriptionById("sub_isolated");
  assert.equal(state.user.peoplePolicy, "account");
});

test("each price grants its own plan", async () => {
  for (const [lookupKey, plan] of [
    ["starter_monthly", "starter"],
    ["starter_yearly", "starter"],
    ["pro_monthly", "pro"],
    ["pro_yearly", "pro"],
  ]) {
    state.user.plan = "free";
    client.subscriptions.retrieve = async () => subscription("active", lookupKey);
    await applySubscriptionById("sub_isolated");
    assert.equal(state.user.plan, plan, lookupKey);
    assert.equal(state.user.billingErrorCode, null, lookupKey);
  }
});
test("unknown prices and prices without a lookup key grant nothing", async () => {
  for (const lookupKey of ["other_product", "ultra_monthly", "pro", null]) {
    state.user.plan = "free";
    client.subscriptions.retrieve = async () => subscription("active", lookupKey);
    await applySubscriptionById("sub_isolated");
    assert.equal(state.user.plan, "free", String(lookupKey));
    assert.equal(state.user.billingErrorCode, "billing_unmapped_price", String(lookupKey));
  }
});
test("a missing price only makes that option unavailable", () => {
  assert.equal(priceIdFor("pro", "yearly"), null);
  assert.equal(priceIdFor("starter", "monthly"), "price_starter_monthly");
  assert.equal(priceIdFor("starter", "yearly"), "price_starter_yearly");
  assert.equal(priceIdFor("pro", "monthly"), "price_pro_monthly");
  assert.equal(checkoutConfigured, true);
});
/**
 * POST checkout as the web app does: always marked as JSON, even without a body.
 * `subscriptions` are the customer's in Stripe, `pages` the checkout pages so far.
 */
async function checkout(body, { role = "owner", subscriptions = [], pages = [] } = {}) {
  db.teamMember = { findUnique: async () => (role ? { role } : null) };
  const sessions = [];
  client.subscriptions.list = async () => {
    state.calls.push("subscriptions");
    return { data: subscriptions, has_more: false };
  };
  client.checkout.sessions.list = async ({ customer, status }) => {
    assert.equal(customer, "cus_isolated");
    state.calls.push("pages");
    return { data: pages.filter((page) => page.status === status), has_more: false };
  };
  client.checkout.sessions.expire = async (id) => {
    pages.find((page) => page.id === id).status = "expired";
  };
  client.checkout.sessions.retrieve = async (id) => pages.find((page) => page.id === id);
  client.checkout.sessions.create = async (input) => {
    sessions.push(input);
    pages.push({ id: `cs_${pages.length}`, status: "open", metadata: input.metadata });
    return { url: "https://checkout.invalid/session" };
  };
  client.billingPortal.sessions.create = async ({ customer }) => {
    assert.equal(customer, "cus_isolated");
    return { url: "https://portal.invalid/session" };
  };
  const response = await app.request(`/teams/${USER}/billing/checkout`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: "https://app.invalid" },
    body: body === undefined || typeof body === "string" ? body : JSON.stringify(body),
  });
  return { status: response.status, body: await response.json(), sessions };
}
test("checkout sells the chosen plan and interval at the server's price", async () => {
  for (const [plan, interval, price] of [
    ["starter", "monthly", "price_starter_monthly"],
    ["starter", "yearly", "price_starter_yearly"],
    ["pro", "monthly", "price_pro_monthly"],
  ]) {
    const { status, body, sessions } = await checkout({ plan, interval });
    assert.equal(status, 200, price);
    assert.equal(body.url, "https://checkout.invalid/session");
    assert.deepEqual(sessions[0].line_items, [{ price, quantity: 1 }]);
    assert.equal(sessions[0].customer, "cus_isolated");
    assert.equal(sessions[0].subscription_data.metadata.people_policy, "account");
  }
});
test("a request without a choice still opens Starter monthly", async () => {
  const { status, sessions } = await checkout(undefined);
  assert.equal(status, 200);
  assert.deepEqual(sessions[0].line_items, [{ price: "price_starter_monthly", quantity: 1 }]);
});
test("Ultra and prices that are not set up are refused with a clear message", async () => {
  for (const [choice, message] of [
    [{ plan: "ultra", interval: "monthly" }, /Ultra isn’t available yet/],
    [{ plan: "pro", interval: "yearly" }, /Pro isn’t available with yearly billing yet/],
  ]) {
    const { status, body, sessions } = await checkout(choice);
    assert.equal(status, 409);
    assert.equal(body.error, "plan_unavailable");
    assert.match(body.message, message);
    assert.equal(sessions.length, 0);
  }
});
test("checkout refuses incomplete choices, price ids, amounts and broken requests", async () => {
  const choice = { plan: "starter", interval: "monthly" };
  for (const bad of [
    {},
    { plan: "pro" },
    { interval: "yearly" },
    { ...choice, plan: "free" },
    { ...choice, interval: "weekly" },
    { ...choice, price: "price_other" },
    { ...choice, amount: 1 },
    null,
    "not json",
  ]) {
    const { status, body, sessions } = await checkout(bad);
    assert.equal(status, 400, JSON.stringify(bad));
    assert.equal(body.error, "invalid_input");
    assert.equal(sessions.length, 0);
  }
});
test("only the workspace owner can start checkout", async () => {
  const choice = { plan: "pro", interval: "monthly" };
  for (const [role, error] of [
    ["member", "owner_only"],
    [null, "forbidden"],
  ]) {
    const { status, body, sessions } = await checkout(choice, { role });
    assert.equal(status, 403);
    assert.equal(body.error, error);
    assert.equal(sessions.length, 0);
  }
});
const STARTER = { plan: "starter", interval: "monthly" };
const PORTAL = "https://portal.invalid/session";
test("a subscription that has not ended opens the billing page, whatever Mokara has saved", async () => {
  for (const status of ["active", "trialing", "past_due", "unpaid", "incomplete", "paused"]) {
    state.user.plan = "free";
    const result = await checkout(STARTER, { subscriptions: [subscription(status)] });
    assert.equal(result.status, 200, status);
    assert.equal(result.body.url, PORTAL, status);
    assert.equal(result.sessions.length, 0, status);
  }
});
test("an ended subscription, an admin grant or another product does not block buying", async () => {
  const other = { ...subscription("active", "other_product"), metadata: {} };
  for (const subscriptions of [
    [],
    [subscription("canceled")],
    [subscription("incomplete_expired")],
    [other],
  ]) {
    // An outdated saved plan does not block it either.
    Object.assign(state.user, { plan: "starter", planOverride: "pro" });
    const result = await checkout(STARTER, { subscriptions });
    assert.equal(result.body.url, "https://checkout.invalid/session");
    assert.equal(result.sessions.length, 1);
  }
});
test("opening checkout twice leaves only the newest page open", async () => {
  const pages = [{ id: "cs_other", status: "open", metadata: {} }];
  await checkout(STARTER, { pages });
  await checkout({ plan: "pro", interval: "monthly" }, { pages });
  assert.deepEqual(
    pages.map((page) => page.status),
    ["open", "expired", "open"],
    "another product's page is left alone"
  );
  // One person at a time, and open pages are closed before subscriptions are read.
  assert.deepEqual(state.calls.slice(0, 3), [`lock checkout:${USER}`, "pages", "subscriptions"]);
});
test("a page paid while it is being closed leads to the billing page", async () => {
  const page = { id: "cs_first", status: "open", metadata: { user_id: USER } };
  const subscriptions = [];
  const pages = [page];
  const opened = checkout(STARTER, { pages, subscriptions });
  client.checkout.sessions.expire = async () => {
    page.status = "complete";
    subscriptions.push(subscription());
    throw new Stripe.errors.StripeInvalidRequestError({ message: "already complete" });
  };
  const { body, sessions } = await opened;
  assert.equal(body.url, PORTAL);
  assert.equal(sessions.length, 0);
});
test("checkout stops with a clear error when Stripe cannot answer", async () => {
  const offline = async () => {
    throw new Stripe.errors.StripeConnectionError({ message: "offline sk_secret" });
  };
  const steps = [
    () => (client.checkout.sessions.list = offline),
    () => (client.subscriptions.list = offline),
    // Closing failed and the page can still be paid.
    () => (client.checkout.sessions.expire = offline),
  ];
  for (const breakIt of steps) {
    const pages = [{ id: "cs_first", status: "open", metadata: { user_id: USER } }];
    const opened = checkout(STARTER, { pages });
    breakIt();
    const { status, body, sessions } = await opened;
    assert.equal(status, 503);
    assert.equal(body.error, "checkout_unavailable");
    assert.match(body.message, /nothing was charged/);
    assert.equal(sessions.length, 0);
  }
});
test("a second click at the same moment is turned away before Stripe is asked", async () => {
  state.busy = true;
  const { status, body, sessions } = await checkout(STARTER);
  assert.equal(status, 503);
  assert.equal(body.error, "checkout_unavailable");
  assert.equal(sessions.length, 0);
  assert.deepEqual(state.calls, [`lock checkout:${USER}`]);
});
test("a checkout that takes too long gets the same clear error", async (t) => {
  t.mock.method(db, "$transaction", async () => {
    throw new Prisma.PrismaClientKnownRequestError("Transaction already closed", {
      code: "P2028",
      clientVersion: "test",
    });
  });
  const { status, body } = await checkout(STARTER);
  assert.equal(status, 503);
  assert.equal(body.error, "checkout_unavailable");
});
test("a new customer is saved even when Stripe then stops answering", async () => {
  state.user.stripeCustomerId = null;
  client.customers.create = async () => ({ id: "cus_isolated" });
  const opened = checkout(STARTER);
  client.subscriptions.list = async () => {
    throw new Stripe.errors.StripeConnectionError({ message: "offline" });
  };
  assert.equal((await opened).status, 503);
  assert.equal(state.user.stripeCustomerId, "cus_isolated");
});
test("two paid subscriptions are recorded for an admin, by updates and by a sync", async () => {
  const both = [
    { ...subscription(), id: "sub_new" },
    { ...subscription("past_due"), id: "sub_old" },
  ];
  client.subscriptions.list = async () => ({ data: both, has_more: false });
  for (const run of [() => syncBillingForUser(USER), () => applySubscriptionById("sub_old")]) {
    state.user.billingErrorCode = null;
    state.events = [];
    await run();
    assert.equal(state.user.billingErrorCode, "billing_duplicate_subscriptions");
    assert.equal(state.events[0].errorCode, "billing_duplicate_subscriptions");
    assert.equal(state.user.plan, "starter");
  }
  both[1].status = "canceled";
  await syncBillingForUser(USER);
  assert.equal(state.user.billingErrorCode, null);
});
test("a late update about an old subscription does not end the current one", async () => {
  const old = { ...subscription("canceled"), id: "sub_old" };
  client.subscriptions.retrieve = async () => old;
  client.subscriptions.list = async () => ({
    data: [{ ...subscription("active", "pro_monthly"), id: "sub_new" }, old],
    has_more: false,
  });
  await applySubscriptionById("sub_old");
  assert.equal(state.user.plan, "pro");
  assert.equal(state.user.billingStatus, "active");
});
test("a new subscription counts even when the list does not have it yet", async () => {
  client.subscriptions.list = async () => ({ data: [], has_more: false });
  await applySubscriptionById("sub_isolated");
  assert.equal(state.user.plan, "starter");
});

/** Ask for the billing page, with an optional change, and return what Stripe was sent. */
async function portal(body, subscriptions = [subscription()]) {
  const sent = [];
  client.subscriptions.list = async () => ({ data: subscriptions, has_more: false });
  client.billingPortal.sessions.create = async (input) => {
    sent.push(input);
    return { url: PORTAL };
  };
  const response = await app.request("/me/billing/portal", {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: "https://app.invalid" },
    body: body && JSON.stringify(body),
  });
  return { status: response.status, body: await response.json(), sent };
}
const PRO = { plan: "pro", interval: "monthly" };
const STARTER_YEARLY = { plan: "starter", interval: "yearly" };
test("a chosen change opens the billing page ready to confirm it", async () => {
  for (const [from, choice, price] of [
    [["starter_monthly", "month"], PRO, "price_pro_monthly"],
    [["starter_monthly", "month"], STARTER_YEARLY, "price_starter_yearly"],
    [["starter_yearly", "year"], STARTER, "price_starter_monthly"],
    [["pro_monthly", "month"], STARTER, "price_starter_monthly"],
    [["pro_yearly", "year"], STARTER, "price_starter_monthly"],
    [["pro_yearly", "year"], STARTER_YEARLY, "price_starter_yearly"],
  ]) {
    const result = await portal(choice, [subscription("active", ...from)]);
    assert.equal(result.status, 200, `${from[0]} to ${price}`);
    assert.equal(result.body.url, PORTAL);
    const [{ customer, flow_data: flow }] = result.sent;
    assert.equal(customer, "cus_isolated");
    assert.equal(flow.type, "subscription_update_confirm");
    assert.deepEqual(flow.subscription_update_confirm, {
      subscription: "sub_isolated",
      items: [{ id: "si_isolated", price, quantity: 1 }],
    });
    assert.equal(flow.after_completion.redirect.return_url, "https://app.invalid/settings");
    assert.equal(state.user.plan, "free", "opening the page changes nothing");
  }
});
test("a change Stripe would apply at the wrong time asks for two steps", async () => {
  for (const [from, choice] of [
    [["starter_yearly", "year"], PRO],
    [["pro_monthly", "month"], STARTER_YEARLY],
  ]) {
    const { status, body, sent } = await portal(choice, [subscription("active", ...from)]);
    assert.equal(status, 409);
    assert.equal(body.error, "plan_change_two_steps");
    assert.equal(sent.length, 0);
  }
});
test("the normal billing page opens when there is no choice or Stripe cannot change it", async () => {
  const second = { ...subscription(), id: "sub_second" };
  const cases = [
    [undefined, [subscription()]],
    [STARTER, [subscription()]],
    [PRO, [subscription("past_due")]],
    [PRO, [{ ...subscription(), schedule: "sub_sched_1" }]],
    [PRO, [{ ...subscription(), cancel_at_period_end: true }]],
    [PRO, [{ ...subscription(), cancel_at: 1900000000 }]],
    [PRO, [subscription(), second]],
  ];
  for (const [choice, subscriptions] of cases) {
    const { status, body, sent } = await portal(choice, subscriptions);
    assert.equal(status, 200);
    assert.equal(body.url, PORTAL);
    assert.equal("flow_data" in sent[0], false);
  }
});
test("Ultra, a missing price, a bad choice or no subscription cannot change a plan", async () => {
  for (const [choice, subscriptions, status, error] of [
    [{ plan: "ultra", interval: "monthly" }, undefined, 409, "plan_unavailable"],
    [{ plan: "pro", interval: "yearly" }, undefined, 409, "plan_unavailable"],
    [{ ...PRO, price: "price_other" }, undefined, 400, "invalid_input"],
    [PRO, [], 409, "no_subscription"],
    [PRO, [subscription("canceled")], 409, "no_subscription"],
  ]) {
    const result = await portal(choice, subscriptions);
    assert.equal(result.status, status);
    assert.equal(result.body.error, error);
    assert.equal(result.sent.length, 0);
  }
});
test("a change the billing page refuses gets a clear error", async () => {
  const asked = portal(PRO);
  client.billingPortal.sessions.create = async () => {
    throw new Stripe.errors.StripeInvalidRequestError({ message: "not enabled in the portal" });
  };
  const { status, body } = await asked;
  assert.equal(status, 503);
  assert.equal(body.error, "plan_change_unavailable");
  assert.match(body.message, /nothing changed/);
});
test("upgrades, downgrades, interval switches and cancellation follow what Stripe has now", async () => {
  Object.assign(state.user, { plan: "starter", planOverride: null, peoplePolicy: "legacy" });
  let now;
  client.subscriptions.list = async () => ({ data: [now], has_more: false });
  // The sync on returning to Mokara, before any update arrives.
  const returning = async (sub) => {
    now = sub;
    await syncBillingForUser(USER);
    const { plan, billingInterval, peoplePolicy } = state.user;
    return [plan, billingInterval, peoplePolicy];
  };
  const yearly = subscription("active", "starter_yearly", "year");
  assert.deepEqual(await returning(yearly), ["starter", "yearly", "legacy"]);
  assert.deepEqual(await returning(subscription()), ["starter", "monthly", "legacy"]);
  const pro = subscription("active", "pro_monthly");
  assert.deepEqual(await returning(pro), ["pro", "monthly", "account"]);
  // A scheduled downgrade keeps the price until the paid period ends.
  const later = { ...pro, schedule: "sub_sched_1" };
  assert.deepEqual(await returning(later), ["pro", "monthly", "account"]);
  assert.deepEqual(await returning(subscription()), ["starter", "monthly", "account"]);
  const ending = { ...subscription(), cancel_at: 1900000000 };
  assert.deepEqual(await returning(ending), ["starter", "monthly", "account"]);
  assert.equal(state.user.billingCancelAt.getTime(), 1900000000 * 1000);
  assert.deepEqual(await returning(subscription("canceled")), ["free", null, "account"]);
});

test("the billing interval is saved with a subscription and cleared when it ends", async () => {
  const apply = async (...args) => {
    client.subscriptions.retrieve = async () => subscription(...args);
    await applySubscriptionById("sub_isolated");
    return state.user.billingInterval;
  };
  assert.equal(await apply("active", "starter_monthly", "month"), "monthly");
  assert.equal(await apply("active", "starter_yearly", "year"), "yearly");
  assert.equal(await apply("past_due", "starter_yearly", "year"), "yearly");
  assert.equal(await apply("canceled", "starter_yearly", "year"), null);
  assert.equal(await apply("active", "other_product", "year"), null);
});
test("an existing customer gets the interval on the next sync", async () => {
  state.user.plan = "starter";
  state.user.billingInterval = null;
  await syncBillingForUser(USER);
  assert.equal(state.user.billingInterval, "monthly");
  client.subscriptions.list = async () => ({ data: [], has_more: false });
  await syncBillingForUser(USER);
  assert.equal(state.user.billingInterval, null);
});
test("only plans with a price can be bought, and Ultra never can yet", () => {
  assert.deepEqual(purchaseOptions(), {
    starter: { monthly: true, yearly: true },
    pro: { monthly: true, yearly: false },
    ultra: { monthly: false, yearly: false },
  });
});

const DAY = 86_400;
const FAILED = 1_800_000_000;
const at = (seconds) => new Date(seconds * 1000);
const openInvoice = (finalized_at, attempted = true) => ({
  created: finalized_at - 3600,
  attempted,
  status_transitions: { finalized_at },
});
/** A Starter customer whose payment failed at FAILED, with a clock the test moves. */
function failedPayment(t, open = [openInvoice(FAILED)]) {
  mock.timers.enable({ apis: ["Date"], now: FAILED * 1000 });
  t.after(() => mock.timers.reset());
  Object.assign(state.user, { plan: "starter", planOverride: null, graceUntil: null });
  const stripe = { status: "past_due", open };
  client.subscriptions.retrieve = async () => subscription(stripe.status);
  client.subscriptions.list = async () => ({
    data: [subscription(stripe.status)],
    has_more: false,
  });
  client.invoices.list = async ({ subscription: id, status }) => {
    assert.equal(id, "sub_isolated");
    assert.equal(status, "open");
    return { data: stripe.open, has_more: false };
  };
  return {
    stripe,
    update: () => applySubscriptionById("sub_isolated"),
    wait: (days) => mock.timers.tick(days * DAY * 1000),
  };
}
test("the grace date is set once and stays the same through retries and late updates", async (t) => {
  const { update, wait } = failedPayment(t);
  await update();
  assert.deepEqual(state.user.graceUntil, at(FAILED + 7 * DAY));
  for (let day = 0; day < 6; day++) {
    wait(1);
    await update();
    await syncBillingForUser(USER);
    assert.deepEqual(state.user.graceUntil, at(FAILED + 7 * DAY));
    assert.equal(effectivePlan(state.user), "starter");
  }
  // The same answer when the first update only arrives now.
  state.user.graceUntil = null;
  await update();
  assert.deepEqual(state.user.graceUntil, at(FAILED + 7 * DAY));
});
test("Free limits apply when the 7 days end, and paying restores the plan straight away", async (t) => {
  const { stripe, update, wait } = failedPayment(t);
  await update();
  mock.timers.tick(7 * DAY * 1000 - 1);
  assert.equal(effectivePlan(state.user), "starter");
  mock.timers.tick(1);
  assert.equal(effectivePlan(state.user), "free");
  wait(3);
  stripe.status = "unpaid";
  await update();
  await syncBillingForUser(USER);
  assert.equal(effectivePlan(state.user), "free");
  assert.equal(state.user.plan, "starter", "still a customer, so no second checkout");
  state.planChanges = 0;
  stripe.status = "active";
  stripe.open = [];
  await update();
  assert.equal(effectivePlan(state.user), "starter");
  assert.equal(state.user.graceUntil, null);
  assert.equal(state.planChanges, 1, "paused items come back");
});
test("a subscription marked unpaid early still keeps its plan for the 7 days", async (t) => {
  const { stripe, update, wait } = failedPayment(t);
  await update();
  wait(2);
  stripe.status = "unpaid";
  await update();
  assert.equal(effectivePlan(state.user), "starter");
  assert.deepEqual(state.user.graceUntil, at(FAILED + 7 * DAY));
});
test("a separate failed payment gets its own 7 days, even if the recovery update was lost", async (t) => {
  const { stripe, update, wait } = failedPayment(t);
  await update();
  // Paid in between, but Mokara never heard. The first invoice is no longer open.
  wait(30);
  stripe.open = [openInvoice(FAILED + 30 * DAY)];
  await update();
  assert.deepEqual(state.user.graceUntil, at(FAILED + 37 * DAY));
  assert.equal(effectivePlan(state.user), "starter");
});
test("another invoice while one is unpaid does not extend the grace period", async (t) => {
  const { update } = failedPayment(t, [
    openInvoice(FAILED + 5 * DAY),
    openInvoice(FAILED),
    // Not charged yet, so not a failed payment.
    openInvoice(FAILED - 3 * DAY, false),
  ]);
  await update();
  assert.deepEqual(state.user.graceUntil, at(FAILED + 7 * DAY));
});
test("an admin grant outlasts a failed payment", async (t) => {
  const { update, wait } = failedPayment(t);
  state.user.planOverride = "pro";
  await update();
  wait(30);
  await update();
  assert.equal(state.user.planOverride, "pro");
  assert.equal(effectivePlan(state.user), "pro");
});
test("a key without invoice access sets the date once; other errors are retried", async (t) => {
  const { update, wait } = failedPayment(t);
  client.invoices.list = async () => {
    throw new Stripe.errors.StripePermissionError({ message: "no access" });
  };
  await update();
  wait(2);
  await update();
  assert.deepEqual(state.user.graceUntil, at(FAILED + 7 * DAY));
  client.invoices.list = async () => {
    throw new Error("network");
  };
  await assert.rejects(update());
  assert.deepEqual(state.user.graceUntil, at(FAILED + 7 * DAY));
});
