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
    planChanges: 0,
  };
  client.subscriptions.list = async () => ({ data: [subscription()], has_more: false });
  client.subscriptions.retrieve = async () => subscription();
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
/** POST checkout as the web app does: always marked as JSON, even without a body. */
async function checkout(body, { role = "owner" } = {}) {
  db.teamMember = { findUnique: async () => (role ? { role } : null) };
  const sessions = [];
  client.checkout.sessions.create = async (input) => {
    sessions.push(input);
    return { url: "https://checkout.invalid/session" };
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
test("only the workspace owner without a paid plan can start checkout", async () => {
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
  state.user.plan = "starter";
  const { status, body, sessions } = await checkout(choice);
  assert.equal(status, 409);
  assert.equal(body.error, "already_subscribed");
  assert.equal(sessions.length, 0);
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
