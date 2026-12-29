# Single source of truth

Facts that more than one part of Mokara needs live once, in `packages/shared`
(`@mokara/shared`). The server enforces them and the website, app, agent tools and admin
console read them. To change one, edit it there. Do not copy it into another file.

This page says where every fact lives, who shows it, and how to change it. It leaves the
numbers out on purpose, so it cannot go out of date: open the file to see them.

## The shared files

| File in `packages/shared/src` | Holds                                                                                             |
| ----------------------------- | ------------------------------------------------------------------------------------------------- |
| `plans.ts`                    | Every plan: name, price, limits, open or closed. Days of grace                                    |
| `plan-offer.ts`               | What starting a paid plan costs, in words: free month, yearly saving, buttons, questions, Terms   |
| `limits.ts`                   | Limits that are the same on every plan: text lengths, counts, file sizes, days                    |
| `options.ts`                  | Fixed choices and their names: statuses, priorities, roles, ticket types, UAT results, file types |
| `errors.ts`                   | Every error code, its words, and whether the page shows it, retries or sends the person elsewhere |
| `agent-access.ts`             | Agent permissions, their descriptions and the ready-made sets                                     |
| `agents.ts`                   | Agents setup connects, their files and folders, the default rule, skill names, the setup file     |
| `task-sizes.ts`               | Task sizes and the working days each one takes                                                    |
| `passwords.ts`                | Password rule and its wording                                                                     |
| `usernames.ts`                | Username rule and its wording                                                                     |
| `format.ts`                   | How dates, times, sizes, numbers and "2 tasks" are written                                        |

Import a file directly, such as `@mokara/shared/plans`. There is no index file. To see who
reads one, run `git grep '@mokara/shared/plans'`.

## Pricing and plans

| Where people see it             | File                                                      | Gets its facts from            |
| ------------------------------- | --------------------------------------------------------- | ------------------------------ |
| Pricing cards, table, questions | `app/(marketing)/pricing/pricing-data.ts`                 | `plan-facts.ts`, `plans.ts`    |
| "How many of you are there?"    | `app/(marketing)/pricing/PlanFinder.tsx`                  | `plans.ts`                     |
| Settings, Plan tab              | `app/(app)/settings/PlanTab.tsx`, `billing-copy.ts`       | `plan-facts.ts` and the server |
| Sign-up                         | `components/AuthLayout.tsx`, `app/signup/page.tsx`        | `plan-facts.ts`, `plans.ts`    |
| Home and Product                | `app/page.tsx`, `app/(marketing)/product/page.tsx`        | `plans.ts`, `limits.ts`        |
| Support guide                   | `app/(marketing)/docs/support/page.tsx`                   | `plans.ts`, `limits.ts`        |
| Admin console filters           | `packages/admin/src/assets.ts`                            | `plans.ts`                     |
| Limits the server enforces      | `backend/src/lib/plans.ts`, `quota.ts`, `entitlements.ts` | `plans.ts`                     |
| Checkout and plan changes       | `backend/src/lib/billing.ts`, `routes/billing.ts`         | `plans.ts`                     |

Every sentence about the free month or paying yearly comes from `plan-offer.ts`. Settings, the
pricing page and its questions, sign-up and the Terms show it, and checkout follows its
`startsFree` rule. A test fails when a page writes its own.

`frontend/lib/plan-facts.ts` turns a plan into the rows people read. Pricing and Settings
both use it, and a test compares them, so they cannot disagree again.

The amount charged is the one on the Stripe price. `monthlyUsd` is only what the pages say,
so change both together.

### Add or open a plan

1. Add an entry to `PLANS`, or set `open: true` on one that is there. Order is smallest first.
2. For an open plan, run `pnpm typecheck`. It fails in `billing.ts` until `PRICE_IDS` has the
   monthly and yearly price. Add the settings to `packages/backend/.env.example` too.
3. In Stripe, create the two prices with the lookup keys `<plan>_monthly` and `<plan>_yearly`,
   and allow the plan in the billing portal.
4. A new id also needs a migration. Run `pnpm --filter @mokara/shared test`; it names the
   database checks that still refuse the id.

The cards, table, plan finder, questions, Settings, sign-up, support guide and admin filters
then include it with no further edit. This was tried with a made-up fifth plan.

Never set `open: false` on a plan people have paid for. The server would stop recognising its
price and move them to Free. To stop selling it, empty its price settings.

### Change a price or a limit

Edit the entry in `PLANS`. For a price, change Stripe as well. A lower limit applies to
existing customers, so read `plan-enforcement.ts` first.

## Features

| Feature                | Server                                             | App                                    | Rules it reads                              |
| ---------------------- | -------------------------------------------------- | -------------------------------------- | ------------------------------------------- |
| Tasks, steps, comments | `routes/tasks.ts`, `subtasks.ts`, `comments.ts`    | `app/(app)/tasks`                      | `options.ts`, `limits.ts`, `task-sizes.ts`  |
| Attachments            | `routes/attachments.ts`                            | `app/(app)/tasks`                      | `plans.ts`, `limits.ts`                     |
| mDrive files           | `routes/files.ts`, `lib/workspace-files.ts`        | `app/(app)/files`                      | `plans.ts`, `limits.ts`, `options.ts`       |
| Teams and projects     | `routes/teams.ts`, `invitations.ts`, `projects.ts` | `app/(app)/teams`                      | `plans.ts`, `limits.ts`, `options.ts`       |
| KPIs and analytics     | `routes/kpis.ts`, `kpi-goals.ts`, `analytics.ts`   | `app/(app)/analytics`                  | `options.ts`, `limits.ts`                   |
| Support tickets        | `routes/support.ts`, `support-public.ts`           | `app/(app)/support`, `app/ticket-form` | `plans.ts`, `limits.ts`, `options.ts`       |
| Website testing (UAT)  | `routes/uat.ts`, `lib/uat.ts`                      | `app/(app)/uat`                        | `limits.ts`, `options.ts`                   |
| GitHub                 | `routes/github.ts`, `lib/github*.ts`               | `app/(app)/settings`                   | `plans.ts`, `errors.ts`                     |
| Agents (MCP)           | `src/mcp`, `routes/agent-sync.ts`                  | `app/(app)/settings`, `app/mcp`        | `agent-access.ts`, `limits.ts`, `errors.ts` |
| Billing                | `routes/billing.ts`, `lib/billing.ts`              | `app/(app)/settings`                   | `plans.ts`                                  |
| Accounts and sign-in   | `routes/auth.ts`, `social-auth.ts`                 | `app/login`, `app/signup`              | `passwords.ts`, `usernames.ts`, `limits.ts` |
| Admin console          | `routes/admin*.ts`                                 | `packages/admin`                       | `plans.ts`, `options.ts`                    |

`backend/src/lib/validation.ts` checks what people send, using the same files as the forms.

## Agents

- Permissions and ready-made sets: `agent-access.ts`. The consent screens, Settings, the Agents
  page and the server share it.
- Tools: each one is registered in `backend/src/mcp`. The guide's list is
  `frontend/lib/mcp-tools.ts`. A test fails when the two lists differ.
- Agents that setup supports: `agents.ts`. The setup command, `/setup.md` and the guide read it.
- Limits an agent meets: `limits.ts`, the `agent…` entries.

## Questions and answers

| Page    | File                                      |
| ------- | ----------------------------------------- |
| Home    | `app/page.tsx`                            |
| Agents  | `app/(marketing)/agents/page.tsx`         |
| Pricing | `app/(marketing)/pricing/pricing-data.ts` |

Answers are written by hand, since each page asks different things. Plan names, prices, sizes
and days inside them come from the shared files.

## Public documents

| Page                    | File                                                          |
| ----------------------- | ------------------------------------------------------------- |
| Documentation list      | `app/(marketing)/docs/page.tsx`, `lib/documentation-links.ts` |
| Agent guide             | `app/(marketing)/docs/mcp/page.tsx`, `lib/mcp-tools.ts`       |
| Support guide           | `app/(marketing)/docs/support/page.tsx`                       |
| Setup prompt            | `app/setup.md/route.ts`                                       |
| Website and footer menu | `lib/site-links.ts`, `components/SiteFooter.tsx`              |
| Terms, Privacy, Cookies | `app/(legal)`, `lib/legal-links.ts`                           |

## Errors

Every failure is `{ error, message }`. The code must be in `errors.ts`: server error classes
only accept an `ErrorCode`, so an unknown one does not compile. The frontend looks the code up
there and `hooks/useAsyncError.ts` shows it.

To add an error, add its entry to `errors.ts` under the matching heading, then throw it.

## Add a choice or a limit

- **Choice**, such as a ticket type: add it to `options.ts`. If the database checks that column,
  the test tells you to write a migration.
- **Limit**: add it to `limits.ts`, then use it in `validation.ts` and in the form.

## What stops copies coming back

`pnpm --filter @mokara/shared test` runs in CI and fails when:

- a list of choices is written out again outside the shared package
- a plan name, id or price is typed into another file
- a limit is a plain number in the server's checks or a form
- an error code has no words
- the database would refuse a choice or a plan
- the agent guide and the server list different tools

If it stops you, import the value. Only add an exception to the test when the text is not a
fact about Mokara, such as example data.

## Edited by hand

These repeat facts and cannot import them. Check them when you change the matching value.

| Place                                              | Repeats                                                                                    |
| -------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| Terms, Privacy and Cookies in `app/(legal)`        | Team size, price wording, days for invitations and sign-in. The owner decides this wording |
| Database checks in `packages/db/prisma/migrations` | Choices and plan ids. The test compares them                                               |
| `public/skills`, `public/docs`                     | Limits an agent needs. Plain text for agents                                               |
| Stripe prices and billing portal                   | Amounts and which plans can be changed to                                                  |
| Changelog                                          | What was true at that release                                                              |
| Older PRDs in this folder                          | What was decided at the time                                                               |
