# PRD-11 — Subscription Plans & Billing

> **Status (2026-09-07): Phase 1 + the Phase 2 Starter slice are COMMITTED and
> PUSHED to `dev` (`b1b8162` + `278c75e`); manifests now at **0.1.4** —
> tagging is the owner's own step. Production Stripe
> is configured by the owner (keys, webhook, live price).** §6.1 landed on
> Stripe direct, §6.2 on USD, §6.7 on cards+Link; §6.3 (Pro/Ultra prices) and
> §6.4 (trials) stay open (trials decided 2026-12-27). Pro/Ultra products were deliberately NOT created
> (launch Free + Starter only — adding a tier = one Stripe price + one
> `PLAN_BY_PRICE_LOOKUP_KEY` entry + one env id).
>
> **Not built yet:** §6.3/6.4 decisions · 2.5 annual toggle · 2.6
> priority-support copy (nothing published yet) · Pro/Ultra tiers · Phase 3
> polish queue (all five) · two 1.x refinements intentionally skipped: the
> 1.2 row done-count chip and a drop-zone/progress for uploads (creation-time
> paperclip only). §7 notes describe the code as written.

## 1. Model decision

**Open-core, hosted-paid.** Self-hosting (the GHCR images) stays free forever —
no license enforcement, no phone-home. Subscriptions sell the hosted instance:
we run it, back it up, keep it updated. This is the honest fit for what Mokara
is today and the fastest to ship (zero license machinery needed).

Pricing is **flat per account** (not per seat). Member caps pair naturally
with flat tiers; per-seat pricing would have no reason to cap.

## 2. Tier ladder (Starter minted; Pro/Ultra PROPOSED)

| Tier    | Price  | Members | Workspaces        | Storage | Notes                                                   |
| ------- | ------ | ------- | ----------------- | ------- | ------------------------------------------------------- |
| Basic   | Free   | 3       | personal + 1 team | 1 GB    | current behaviour                                       |
| Starter | $4/mo  | 8       | personal + 3      | 10 GB   | small real teams — **minted live on Stripe 2026-09-07** |
| Pro     | $15/mo | 25      | personal + 10     | 50 GB   | growing companies — not minted                          |
| Ultra   | $29/mo | 50      | personal + 20     | 200 GB  | larger teams — not minted                               |

The Members column means unique people across all owned workspaces for paid plans, including the owner; Free remains per workspace. Storage (§5) is shared account-wide as well.

Active GitHub repositories per user: 3 on Free and Starter, 10 on Pro and 25 on Ultra. GitHub connections belong to a person, so this limit uses the best plan among the person's own and those of the owners whose workspaces they are in (never the sum), including operator grants. Every other limit follows the workspace owner.

A plan change pauses or restores GitHub repositories and support websites right away. A background check repeats this every hour on Mokara's hosted service, in case a change was missed. See `packages/backend/src/lib/plan-limit-worker.ts`. Self-hosted has no limit.

Public pricing includes small, display-only MYR estimates on all paid tiers. One manually maintained rate/date in `pricing-data.ts` drives the amounts (initially USD 1 = MYR 4.082, BNM display dated 14 October 2026). The page labels the estimate date and explains that checkout charges USD and bank rates/fees vary. This is not live FX or fixed-MYR billing; Free remains Free.

**Currency (§6.2, DECIDED 2026-09-06): USD base prices.** The ladder is
international from launch, so prices are set in USD: US-market buyers pay
exact USD on USD cards (no conversion anywhere), everyone else's issuer
converts as it already does for global SaaS, and USD revenue matches our
USD-denominated infra costs — only profit crosses FX at payout (MY settles
MYR-only; multi-currency settlement is not offered in MY). Localization was
deliberately deferred: Stripe's guidance is that Adaptive Pricing needs the
price currency to match a settlement currency, so an RM-anchored base +
Adaptive Pricing (customers pay 100+ local currencies, 0% merchant fee, 2–4%
ridden in the customer's rate, subscriptions = cards/Apple/Google only —
compatible with §6.7) is the revisit path **if** non-US conversion data ever
justifies it. Manual `currency_options` per market: not before scale.

Rationale recorded in the brainstorm:

- **Free stays at 3** — it is already the DB-enforced behaviour (the
  `enforce_max_team_members` trigger) and 3 is enough for a real trio who will
  outgrow it. Lower kills word of mouth; higher gives away the cheapest
  conversion moment.
- **$2 was rejected** — Stripe fees (~30¢ + ~3%) eat ~18% of a $2 charge, and
  the price is too close to free to anchor value. Minimum sensible tier $3–4.
- **Workspaces count as the secondary axis** — otherwise a company shards into
  N free teams of 3.
- **Owner-wide people allowance (2026-10-14)** — owner approved Starter 8, Pro 25 and Ultra 50 unique people, including the owner, across every personal/team workspace that account owns for new registrations and new paid purchases. Existing accounts retain legacy per-workspace allowances, including same-tier renewals; legacy Ultra retains unlimited people/workspaces. A new subscription or paid-tier change permanently adopts the shared policy. Duplicate memberships count once; foreign-owned workspaces do not count. Existing over-cap memberships retain access; new distinct people cannot join while full. Existing collaborators can still join another owned workspace, subject to the team-workspace cap. Free stays at 3 members per workspace; self-hosted remains unlimited. See [account-people.md](account-people.md).
- **Pro/Ultra pricing revision (2026-10-14)** — public prices are Pro $15/month and Ultra $29/month; Ultra permits 20 team workspaces. Backend entitlements now match these capacity ceilings, including operator grants. Pro/Ultra are still not available through Stripe checkout. Starter price/workspace/storage/file allowances are unchanged.

Annual toggle (2 months free) agreed as a later addition, not launch-blocking.

## 3. Enforcement model

- The hard 3-member **Postgres trigger is superseded** — a trigger cannot know
  the owner's plan. Enforcement moves to the backend invite route
  (plan check → friendly `team_full`-style 409). The trigger gets dropped or
  neutered in the billing migration.
- Entitlements live server-side: a plan lookup on the gated routes (invite,
  workspace create, future feature gates).
- **Downgrade = freeze, never delete.** A team over its new cap keeps working
  read/write; only _new_ member joins are blocked until back under the cap.
  Data is never removed by a downgrade.

What happens to each limit after a downgrade
([#120](https://github.com/rekabytes/mokara/issues/120) and
[#121](https://github.com/rekabytes/mokara/issues/121) added the two pauses):

| Limit                      | After a downgrade                                                                                                                                   |
| -------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| People                     | Everyone already in stays. Nobody new can join until the account is back under the limit.                                                           |
| Team workspaces            | Existing workspaces keep working. New ones are blocked.                                                                                             |
| Storage                    | Existing files can still be downloaded. New uploads are blocked while over the limit.                                                               |
| Largest file               | Existing files stay. The smaller limit applies to new uploads.                                                                                      |
| Active GitHub repositories | Extras are paused. The most recently synced stay active, and people can choose others. An upgrade restores the paused ones.                         |
| Support websites           | Extras are paused. The oldest stay on, and the owner can choose others. Free includes none, so all are paused. An upgrade restores the paused ones. |
| Support tickets each month | The smaller limit applies straight away. Existing tickets stay and can still be answered.                                                           |
| Website testing            | No change. New screenshots need free storage.                                                                                                       |

A cancelled subscription keeps its plan until the paid period ends.
Self-hosted Mokara has no plans, so nothing is paused.

## 4. Feature adds → Free & Starter (settled 2026-09-05)

Pro and Ultra feature sets are deferred — decided once Starter is live.

**Baseline:** Free keeps everything that exists today — tasks, comments,
notifications, projects/KPIs, 14-day analytics, 3 members. Nothing existing is
ever taken away or gated.

### Free — what we add

- **Subtasks / checklists** — tasks are flat today; the biggest product gap.
- **Due-soon notifications** — in-app, computed from existing data; no
  scheduler, no email. Makes due dates feel real. (Shipped as `due_soon`
  notification rows, 1.5 — the original "banner" framing was superseded.)
- **Attachments, 1 GB** (§5) — ships on every tier; capacity is the gate,
  not the feature.
- **Polish queue** (§7 Phase 3, one at a time): global search · ⌘K command
  palette · duplicate task · calendar view · markdown descriptions.

### Starter — what we add

- **Capacity unlock:** 8 members · 3 workspaces · 10 GB attachments.
- **Workspace logo/icon** — per-workspace image, rides the attachment upload
  plumbing; Starter workspaces feel "theirs".
- **Priority support** — a promise from day one, zero build.

Standing rule: gate on new features and capacity only. Considered and rejected
for Starter (2026-09-05): guests/read-only members, saved filters/views.

## 5. Storage & file attachments (BUILT — first feature of the ladder)

Agreed in the 2026-09-05 brainstorm: attachments ship on **every** tier — the
feature is table stakes and must never be the paywall; **capacity** is the
upsell. Quotas are **per owner account**, shared across every personal and team workspace that account owns (updated 2026-10-14). All members’ uploads charge the workspace owner’s pool, never the uploader’s own plan. Creating a workspace does not increase storage. Existing files remain accessible when an account is over its new shared cap; only new uploads are blocked.

| Tier    | Account-wide quota | Per-file cap |
| ------- | ------------------ | ------------ |
| Basic   | 1 GB               | 25 MB        |
| Starter | 10 GB              | 100 MB       |
| Pro     | 50 GB              | 250 MB       |
| Ultra   | 200 GB             | 1 GB         |

- Market check: Trello 10 MB/file, Asana 100 MB total, ClickUp 100 MB total,
  Notion 5 MB/file — 1 GB free is already among the most generous. The owner's
  first idea (3 GB free / 5 GB starter) was revised: the free→starter jump must
  be 10× to be a reason to pay (1→10), and 3 GB free mostly attracts
  backup-drive abuse.
- **Per-file caps are the real abuse control**, more than totals — legit task
  use is screenshots (KBs) and documents (MBs); video gets capped out.
- **Over quota = freeze, never delete** (mirrors §3): uploads rejected,
  existing files stay downloadable.
- Infra: R2-style zero-egress object storage (S3-compatible API). At these
  sizes storage costs pennies; S3 egress fees are the thing that kills —
  avoid. Self-hosted instances point at their own S3-compatible bucket via
  env (open-core stays honest — no phone-home, no Mokara-side proxy).
- **KPI binding is personal (owner decision 2026-09-05, built):** a member may
  bind only KPIs they created — `bindingDenial` checks ownership and answers
  `kpi_not_owner` (403); PUT /tasks/:id/kpis preserves teammates' bindings and
  counts their weight into the ≤100 budget, replacing only the actor's own
  rows. The chip offers only the actor's KPIs; teammates' bindings stay visible
  on the task row and in progress math. Verified live (see .pi/memory.md).
- Build note: quotas need entitlements (§7 Phase 1.1) to check against, so
  attachments land after the entitlements step, not before.

## 6. Open decisions — and what each one gates

| #   | Decision                      | Options                                                                                                                                                                                                                                        | Gates      |
| --- | ----------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------- |
| 1   | Payment processor             | **DECIDED 2026-09-07: Stripe direct** (live account, recurring proven). Managed Payments stays a later dashboard-side question — same integration shape; third-party MoR (Paddle / LS) dropped                                                 | —          |
| 2   | Currency                      | **DECIDED 2026-09-06: USD base prices** (global launch; localization deferred — see §2). The "RM + local methods" argument had already been retired by §6.7; reversible later via an RM-anchored base + Adaptive Pricing or `currency_options` | —          |
| 3   | Final prices + annual Starter | **partly settled** — Starter $4 minted live 2026-09-07; Pro $15 / Ultra $29 PROPOSED, not minted                                                                                                                                               | paid tiers |
| 4   | Trials                        | **DECIDED 2026-12-27: one free month per account**, on Starter or Pro, paid monthly, with a card (2.2)                                                                                                                                         | — (built)  |
| 5   | Grandfathering sentence       | **DECIDED 2026-09-05** — §6.5 default adopted (enforce at join/create; over-cap freezes)                                                                                                                                                       | — (built)  |
| 6   | Plan holder                   | **DECIDED 2026-09-05** — §6.6 default adopted (plan on the USER; workspace tier = leader's plan)                                                                                                                                               | — (built)  |
| 7   | Subscription payment methods  | **DECIDED 2026-09-06: recurring-capable methods only — cards + Link. FPX and GrabPay are not used for subscriptions** (Stripe docs verified: both are single-use, excluded from Checkout subscription/setup mode)                              | Phase 2    |

- **§6.5 recommended default:** caps are enforced at join/create time only;
  existing over-cap state freezes (§3 rules). Nobody loses access to anything
  they already have.
- **§6.6 recommended default:** plan lives **on the user**; a workspace's
  tier = its **leader's** plan; the workspace-count cap counts team
  workspaces the user leads. One checkout per account, and "personal + N
  workspaces" falls out naturally. A per-workspace plan would mean paying
  twice for two workspaces and fights the ladder design.
- Phase 1 can start without decisions 1–4. Only 5 and 6 gate code. **(Now
  moot: 1/2/5/6/7 are decided and built; only 3 (Pro/Ultra prices) and 4
  remain.)**

## 7. Development plan — phase by phase

Dependency map: **Phase 0 → Phase 1 → Phase 2**; **Phase 3 runs parallel any
time**. Inside Phase 1 the order matters: 1.1 before 1.3, 1.3 before 1.4.
Every phase = small features, one commit each, gates green before done (§8).
Touchpoints use the repo's real paths.

### Phase 0 — decisions (no code, unblocks everything)

Output: a "Phase 0 decisions" block appended to this PRD — value + date each.

- [x] Processor chosen (§6.1): **Stripe direct** (2026-09-07) — the one live
      account, recurring proven; Managed Payments stays a later dashboard-side
      question, the integration shape is identical.
- [x] Grandfathering sentence approved (§6.5 default, adopted 2026-09-05).
- [x] Plan holder model confirmed (§6.6 default, adopted 2026-09-05).
- [x] Subscription payment methods decided (§6.7, owner 2026-09-06): recurring
      methods only — cards + Link; FPX/GrabPay not used for subscriptions.
- [x] Deploy-mode signal chosen: `DEPLOY_MODE` (default `self_hosted` =
      unlimited), deliberately not derived from any payment credential.
- [x] Currency confirmed (§6.2, decided 2026-09-06: USD base prices).
- [ ] Final prices confirmed (§6.3).
- [x] Trial policy: one free month per account, on a monthly plan, with a card (2026-12-27).

### Phase 1 — the floor (billing can't exist without these)

**1.1 Entitlements**

- Goal: the server knows every account's plan and enforces the caps.
- DB: migration adds `plan` to users (TEXT + `users_plan_check`, default
  free — plain string + CHECK is this schema's convention, there are no Prisma
  enums) and drops the `enforce_max_team_members` trigger. Billing fields
  (grace_until, period_end) wait for Phase 2.
- Backend: `lib/entitlements.ts` — denial-shaped checks (`joinDenial`,
  `teamCountDenial`, `memberLimitForPlan`) reading caps from `lib/plans.ts`, the
  one tier→caps table; container-scope's `{status,error,message}|null` shape so
  no helper needs a Hono Context. Self-host mode: `DEPLOY_MODE=self_hosted`
  (the default) → every account reads unlimited; billing routes MOUNT but
  answer `billing_not_configured` 409 (the attachments_disabled posture —
  corrected from "stay unmounted", 2026-09-07; open-core stays zero
  phone-home either way). Create-team, invite AND accept all
  check; accept re-checks inside a transaction behind a `FOR UPDATE` lock on the
  team row, which is what keeps two simultaneous accepts from both fitting
  (the trigger's old job). Answers: `team_full` (cap of the leader's plan),
  `workspace_limit` (§6.6), plus `member_limit` + `has_logo` on team responses.
- Frontend: new codes mapped in `lib/errors.ts`; ContainerSwitcher surfaces
  the workspace-limit error.
- Done when: a 4th invite on a free-led workspace 409s with friendly copy; a
  team create beyond the cap 409s; a self-host instance ignores all caps.

**1.2 Subtasks**

- Goal: checklists inside a task.
- Shape decision (BUILT): **flat `subtask_items`** (task_id FK cascade, title,
  done, position) — not child tasks; recursion and per-item assignment stay
  out. No `author_id`: a checklist is task content, so any member may edit it
  (like the title), and items carry no ownership claim. There is **no GET list
  route** — the checklist is embedded in every task response and the drawer
  renders the array it was given.
- API: items embedded in task responses; POST/PATCH/DELETE item routes
  (member-of-container authorisation, mirroring comments).
- Frontend: checklist block in the task drawer; the optional row done-count
  chip was SKIPPED (2026-09-07 — "if cheap" didn't hold: the row is already
  full at one line).
- Done when: add / check / uncheck / delete / reorder persists across
  reloads.

**1.3 Attachments + storage quota**

- Goal: files on tasks, counted against the workspace quota.
- Infra: S3-compatible bucket via env (endpoint/bucket/keys). Unset in
  self-host → uploads answer `attachments_disabled`, friendly error; nothing
  else degrades.
- Flow (BUILT — this is §7's documented fallback, promoted because the
  recommended path was blocked here): **proxy both directions** through the
  backend. Presigned PUT would need `connect-src` opened to a bucket origin
  that is a per-deployment RUNTIME value (our CSP is enforced
  `default-src 'self'`), a CORS rule every self-hoster must remember, and a
  lifecycle rule for objects uploaded but never confirmed. Downloads ride
  `GET /attachments/:id/download` (a navigation, so CSP does not apply) and
  always carry `Content-Disposition: attachment` — an uploaded HTML file can
  never render under our origin. Bodies are held in memory only for the length
  of a request, bounded by the plan's per-file cap. Row is written AFTER the
  put succeeds: a failed insert orphans an invisible object, a failed put
  leaves nothing listed.
- DB: `attachments` — task FK cascade, workspace_id denormalised (quota
  sums), uploader_id, filename, size_bytes, content_type, storage_key,
  created_at.
- Rules: quota summed by `lib/quota.ts` (task files **plus** the container
  logo — see 1.4, otherwise the logo escapes the quota it is billed into);
  over quota → `quota_exceeded`, uploads rejected, files never deleted;
  per-file cap → `file_too_large`; **delete = uploader ONLY** (owner decision
  2026-09-05 — "only owner of the image can delete it", superseding the
  payer-cleanup rationale; verified live: two non-uploader members got 403,
  the uploader got 204). Accepted consequence: if an uploader later leaves the
  team, nobody can remove their file — the quota cap still bounds total
  exposure.
- Frontend (as built, 2026-09-07 correction): files are a CREATION-TIME
  affordance — the New task modal drafts them (paperclip picker, removable
  chips; no drop zone, and the XHR progress callback is unused); the drawer
  shows a read-only strip in the description area (thumbnails + PDF chips,
  uploader-only hover delete, hidden when empty); download and delete as
  specced.
- **Comment attachments (owner iteration, built 2026-09-05):** files can ride on
  COMMENTS as well as tasks — `attachments` gained a nullable `comment_id`
  beside a now-nullable `task_id`, with `attachments_owner_check` enforcing
  exactly-one-owner; `team_id` stays denormalised so the quota sum never
  changes. `storageKey` gained a scope segment
  (`teams/<team>/{tasks|comments}/<id>/<file>`). **Comments accept images and
  PDFs only** (`unsupported_type` otherwise — the owner's allowlist; task
  uploads were later brought to the same rule — as of 2026-09-05 BOTH
  surfaces are images+PDFs only, the earlier type-agnostic asymmetry was
  retired); **a comment still
  needs text alongside its files** (the two-phase create→upload flow can't
  enforce "body or file" atomically; image-only comments would need multipart
  comment creation — later). Files embed in every comment response. Deletion is
  uploader-only (inherited), and deleting a comment or task now purges its
  stored bytes best-effort — that orphan leak existed for task files already
  and is closed for both. Verified live: png/pdf 201, txt/exe 400
  `unsupported_type`, non-uploader delete 403, comment delete → file 404,
  task delete → attachments 404 (fully self-cleaning probe).
- Done when: upload→download round-trips; the quota math blocks the Nth GB;
  a self-host instance without bucket config degrades gracefully.

**1.4 Workspace logo/icon**

- Goal: per-workspace image. It was planned as a Starter perk; every plan has it,
  and the pricing page no longer lists it.
- BUILT: `teams.logo_key` / `logo_bytes` / `logo_type` (three columns, not an
  attachments row: a logo has no uploader-visible history, exactly one object
  per workspace, and hangs off the container not a task). `logo_bytes` exists
  so `lib/quota.ts` can honestly count it against the owner's shared account storage.
  `has_logo: boolean` on team responses (not a URL — the client builds
  `/api/teams/:id/logo`), leader-only PUT/DELETE, served `no-cache`. After a
  change the client adds a version to the address, so open pages show it too.
- Reuses 1.3's plumbing (`putObject`/`getObjectBytes`/`deleteObject`) but not
  its table. Frontend: `TeamTile` in the switcher, on the
  Team page and in Settings. The Team page's `…` menu sets and removes it.
- Done when: leader sets and removes it; members see it everywhere the
  workspace is named.

**1.5 Due-soon notifications (was: basic banner)**

- Goal: due dates feel real without a scheduler.
- Backend: **persistent rows** in the `notifications` table — one row per
  matching task per user, type `due_soon`. Same 48h horizon, same exclusion
  of `done`/`canceled`. No cron, no email. Rows are produced by
  `regenerateDueSoonFor[User|Team]` in `lib/notifications.ts` and hooked
  into: `createTask`, `PATCH /tasks/:id` (status / due_date / assignee),
  `DELETE /tasks/:id`, accept-invite, and once per session-start on
  `GET /notifications` (the safety net for missed updates between requests).
- Frontend: rendered through the same notification feed as the rest of
  PRD-05 — bell badge surfaces the unread count, drawer rows are deep-links
  into the task drawer (same `setSelectedId` + `router.push("/tasks")` pattern
  as the other types). Overdue rows use a red icon, coming-up rows use amber;
  body reads "<task> is overdue" / "<task> is coming due". Dismissal is
  mark-read, which persists across devices and sessions (the per-tab Jotai
  dismissal that the Phase 1.5 banner used is gone with the banner).
- Why the move: the page-top strip was an attention surface that competed
  with the board and lived on /tasks only; the same set belongs in the
  single notification surface, where it gets the bell badge for free and
  the same persistence as the rest of the feed. No new migration needed —
  the notifications table already accepts arbitrary string types.
- Done when: every overdue + ≤48h task surfaces as a `due_soon` row in the
  drawer (with the right icon + body), status / due_date / assignee / delete
  mutations keep the set honest, and accept-invite fills in the new member's
  cross-team view; zero timers, zero background jobs.

### Phase 2 — money

**Status 2026-09-07: the Starter slice (2.1–2.4b, 2.7, 2.8) is BUILT and on
`dev`; 2.5/2.6 stay open with §6.3/6.4.** Recon ran 2026-09-06 against the
live Stripe account (Rekabytes Enterprise, MY, MYR default, charges + payouts
active, two monthly MYR subscriptions already running for another product —
recurring billing on this account is proven); the shape below is what Stripe's
own integration planner accepted for Mokara, and §6.1 then landed on the
Stripe track.

**2.1 Plans config** — `lib/plans.ts` stays the single source: tier → caps +
price references. Prices are USD (§6.2). One Product per paid tier; every
Price carries a `lookup_key` (e.g. `starter_monthly`) so tier→price maps
through env without hardcoding generated IDs. Payment methods: cards + Link only (§6.7).

The backend knows four prices ([#124](https://github.com/rekabytes/mokara/issues/124)):

| Plan and interval | Server setting                | Stripe lookup key |
| ----------------- | ----------------------------- | ----------------- |
| Starter monthly   | `STRIPE_PRICE_STARTER`        | `starter_monthly` |
| Starter yearly    | `STRIPE_PRICE_STARTER_YEARLY` | `starter_yearly`  |
| Pro monthly       | `STRIPE_PRICE_PRO_MONTHLY`    | `pro_monthly`     |
| Pro yearly        | `STRIPE_PRICE_PRO_YEARLY`     | `pro_yearly`      |

The setting is the price to charge. The lookup key decides the plan it grants. An
empty setting only makes that option unavailable. Checkout takes
`{ plan, interval }` ([#125](https://github.com/rekabytes/mokara/issues/125)) and
the server picks the price; a price id or an amount in the request is refused. An
empty request means Starter monthly.
Ultra, or a price that is not set up, answers `plan_unavailable` 409.

`GET /me/billing` returns `purchase_options`, the plans and intervals with a
price set up, and `billing_interval`, how the customer pays now. Ultra is always
unavailable until it opens. The interval is saved from Stripe with each
subscription update and cleared when the subscription ends
([#128](https://github.com/rekabytes/mokara/issues/128)).

**2.2 Checkout** — `POST /teams/:id/billing/checkout` (leader-only —
`owner_only` 403) first asks Stripe about the customer
([#126](https://github.com/rekabytes/mokara/issues/126)): a subscription that has
not ended opens the billing page instead, checkout pages left open are closed, and
if Stripe cannot
answer, or another click is still being handled, it stops with `checkout_unavailable` 503. Otherwise it
creates a Stripe-hosted **Checkout
Session in `subscription` mode** (redirect; zero billing UI; no card data
touches our server) with `user_id`/`team_id` in the session AND
subscription metadata. The client redirect **never** grants the plan; only
the webhook — or `POST /me/billing/sync`, which runs the identical mapping —
writes entitlements. Routes MOUNT everywhere but answer `billing_not_configured`
409 unless `DEPLOY_MODE=hosted` + both secrets are set (the
attachments_disabled posture; `GET /me/billing` always answers so the settings
tile renders truthfully). The webhook (`POST /billing/webhook`) is the one
public billing surface: signature-verified on the raw body, mounted before
the authed sub-app, 400 on a bad signature, 500 on handler errors so Stripe
retries (every handler re-fetches before applying → retry-safe).
Status mapping (the §6.5 freeze model): active/trialing → plan granted
(price `lookup_key` via `PLAN_BY_PRICE_LOOKUP_KEY` — an unmapped price grants
NOTHING, which also keeps the account's other products out of Mokara);
past_due/unpaid → plan kept until `grace_until`, 7 days after the oldest unpaid
invoice was due, then the Free limits until payment succeeds; anything else →
free, fields cleared. `period_end` tracks the item-level billing clock.

**Free month** — the first subscription an account starts is free for 30 days
(`TRIAL_DAYS`) when it is paid monthly (`startsFree` in `plan-offer.ts`). A yearly plan is charged on the
first day, because its price already leaves out two months. Stripe still asks for a card and charges it when the month ends.
Checkout gives the month only when Stripe lists no Mokara subscription for the
customer, ended ones included, so it cannot be taken twice on one account.
`GET /me/billing` answers `trial`: `available`, `active`, `canceled` (still running,
will not be charged) or null. The pricing page sends a new visitor to
`/signup?from=/settings?start=starter-monthly`; after sign-up, Settings opens
checkout by itself, but only when `trial` is `available`.

**2.3 Lifecycle webhooks** — see 2.2 (built together; `lib/billing.ts` is the
only module that touches Stripe). Event set subscribed at the endpoint:
`checkout.session.completed`, `customer.subscription.created/updated/deleted`,
`invoice.paid`, `invoice.payment_failed`. Billing fields migration:
`20260907120000_billing_fields` (`stripe_customer_id`, `grace_until`,
`period_end`, all nullable).

**2.4 Billing portal** — Stripe **Customer Portal** (no-code; default
configuration): upgrade, downgrade, cancel-at-period-end, change card.
`POST /me/billing/portal` returns the hosted link for whoever has a customer
(`no_subscription` 409 otherwise); we build no billing screens.

With `{ plan, interval }` it opens ready to confirm that change
([#127](https://github.com/rekabytes/mokara/issues/127)). Mokara changes nothing
until Stripe confirms: the webhook, or the sync on return, applies the result. A
subscription with a failed payment, a scheduled change or a cancellation opens the
normal page, because Stripe cannot change it there.

Stripe's billing page settings decide when a change starts. They must allow
switching between the four prices, and delay a change to the end of the period for
both `decreasing_item_amount` and `shortening_interval`. Stripe compares the price
and the interval, not the plan, so Starter yearly to Pro monthly and Pro monthly to
Starter yearly would start at the wrong time. Those answer `plan_change_two_steps`
409: the plan changes first, then the interval. Someone who picks one of them on
Stripe's own page is not stopped.

**2.4b Settings surface (built)** — a "Plan & billing" tile in /settings:
plan word, renew date, amber grace warning, the four caps (∞ = uncapped),
Upgrade (first container the caller leads — the personal workspace always
qualifies) and Manage-billing buttons. The tile syncs-then-reads on mount,
which is also what makes local dev work without a reachable webhook.

**2.5 Annual toggle** (§2, 2 months free) — the backend supports yearly prices
and saves the interval (2.1). On Free, Settings offers every plan and interval in
`purchase_options`, so a plan without a price set up is not shown. People who already
pay switch from Manage billing.

**2.6 Priority support** — a promise, not code: support inbox + response
expectation published on the landing page and settings the day Starter
switches on.

**2.7 Revenue recovery** — zero code: Smart Retries + automated failed-payment
emails + automatic card updates, all Dashboard settings (owner configured the
production account 2026-09-07); the webhook still surfaces
`invoice.payment_failed` for our grace/freeze mapping.

**2.8 Tax** — Stripe Tax free threshold monitoring + a product tax category on
Mokara products (no registrations on the account today; owner configured the
production account 2026-09-07). Whether/when to register for Malaysian
digital-services tax is an accountant question, not code.

### Phase 3 — free polish (never blocks billing; one at a time)

1. **Global search** — `GET /search?q=` over tasks (and comment bodies if
   cheap) across the user's workspaces; ILIKE first, pg_trgm when it gets
   slow.
2. **⌘K command palette** — overlay shell: jump to workspace, jump to task,
   quick-create task; wired to 3.1's results.
3. **Duplicate task** — server-side copy endpoint; button in the drawer.
4. **Calendar view** — month grid of tasks by due date; local-midnight day
   math per house rule.
5. **Markdown descriptions** — render task and comment bodies, sanitised.

## 8. How this plan runs (process rules)

- One commit per feature, staged by path; the owner commits and pushes.
- The owner runs dev servers; agent never does.
- Every new error code lands in `lib/errors.ts` ERROR_RULES — one error map.
- Migrations are hand-written (`migrate dev` hangs interactively); verified
  with `db:migrate:deploy` against the dev Postgres.
- Gates before done: `pnpm typecheck` · `lint` · `format`; fresh-checkout
  typecheck for asset/routing changes (the next-env.d.ts dance).
- CI is the feedback loop — no local builds, ever.
- Phase 1 features ship to production before Phase 2 exists: nothing
  user-visible depends on billing until Starter switches on.

## Phase 0 decisions (recorded 2026-09-05, development started)

| #   | Decision                     | Value                                                                                                                                                                                                                                                            | Basis                                              |
| --- | ---------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------- |
| 5   | Grandfathering               | Enforce at join/create time only; existing over-cap state **freezes** (§3) — nobody loses access to anything they already have                                                                                                                                   | §6.5 recommended default, adopted                  |
| 6   | Plan holder                  | **On the user.** A workspace's tier = its **leader's** plan; the workspace-count cap counts `kind='team'` workspaces the user leads                                                                                                                              | §6.6 recommended default, adopted                  |
| 7   | Subscription payment methods | **Recurring-capable methods only: cards + Link. FPX and GrabPay are NOT used for subscriptions** — verified in Stripe docs 2026-09-06 (both single-use, excluded from Checkout subscription/setup mode), so the restriction is also the platform's own behaviour | owner decision, 2026-09-06                         |
| new | Deploy-mode signal           | `DEPLOY_MODE` env: `hosted` \| `self_hosted` (**default `self_hosted`**). Caps enforce only when `hosted`; `self_hosted` reads unlimited everywhere and billing routes answer `billing_not_configured`                                                           | processor-agnostic — must not depend on decision 1 |
| 1   | Processor                    | **DECIDED 2026-09-07: Stripe direct** — one live account, recurring proven; Managed Payments stays a later dashboard-side question (same integration shape); Paddle/LS dropped                                                                                   | owner decision                                     |
| 2   | Currency                     | **DECIDED 2026-09-06: USD base prices** — global launch anchor; MYR/Adaptive-Pricing localization is a data-driven revisit, not a launch requirement (§2)                                                                                                        | owner decision, 2026-09-06                         |
| 3   | Final prices                 | **partly settled** — Starter $4 MINTED live 2026-09-07; Pro $15 / Ultra $29 remain PROPOSED until those tiers are minted                                                                                                                                         | —                                                  |
| 4   | Trials                       | **DECIDED 2026-12-27: one free month per account**, on Starter or Pro, monthly, with a card                                                                                                                                                                      | owner decision                                     |

Two implementation conflicts found during recon and resolved here:

- **§7 1.5 said `localStorage` for banner dismissal — rejected.**
  `/cookie-policy` publicly states "`localStorage` / `sessionStorage` — not
  used" and the codebase has zero calls. Dismissal is a Jotai atom in
  `lib/tasksView.ts` (per-tab session), which keeps the published privacy
  claim true.
- **§7 1.1 scope widened by one line:** `team_full`'s copy in
  `frontend/lib/errors.ts` hard-codes "3 members maximum" and
  `/teams/[id]` renders a literal `/ 3`. Both become lies the moment plans
  exist, so they are part of the entitlements commit, and team responses gain
  `member_limit`.

Note for verification (updated 2026-09-07): `users.plan` is written by
exactly two paths — the Stripe webhook and `POST /me/billing/sync` — never by
the checkout redirect. On a `hosted` deployment every account starts `free`
and the caps are the free caps until someone pays; exercise them locally by
setting `DEPLOY_MODE=hosted` in `packages/backend/.env`. On `self_hosted`
everything reads unlimited and the billing routes answer
`billing_not_configured`.
