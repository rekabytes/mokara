# Dashboard release notices

Both signed-in dashboards read `GET /api/changelog`. The backend owns the curated
release entries in `packages/backend/src/routes/changelog.ts`. The admin console
proxies this read through its existing authenticated server boundary. The feed
contains public product copy and requires no credentials, database or new env
settings. It must never contain security findings, infrastructure details,
credentials or private customer information.

Add new entries at the beginning of `releases` when a version is ready to ship.
Use the actual version, release date, title, short summary and user-facing changes.
Keep earlier entries to build the readable history. This is a curated changelog,
not an automatic export of commits or issue descriptions. It follows the backend
version installed on that instance, so deploy matching application images.

The client shows a compact bottom-right notice for the newest entry. Clicking it
opens a native modal with the history. X closes only the notice; ignoring it for
30 seconds hides it. Opening the notice also dismisses that release notice.
The timeout never closes an open modal. Escape, its close button or the backdrop
closes the modal. The admin console uses the same timed corner notice and native modal, styled for
its operator interface. The client's What's new sidebar button and the admin masthead
button reopen the notes. Dismissal is a browser preference, not a notification
read receipt: it does not synchronize between devices. Client preferences are
keyed by signed-in user and exact release version. The operator console stores
its preference for that browser. A different release appears again. Blocked
storage does not prevent reading or closing the notice.

The notice is separate from customer notifications and does not alter their unread
counts. Loading failures can be retried from What's new without blocking tasks or
operator data. There is no forced modal, automatic task mutation or analytics.

Checks: backend `node --import tsx --test test/changelog.test.mjs`; frontend from
backend `TSX_TSCONFIG_PATH=../frontend/tsconfig.json node --import tsx --test
../frontend/test/changelog.test.mjs`. Existing API contract tests also cover the
new transport operation.

## Historical releases

The initial history includes all 28 published stable Git tags through v0.2.18,
verified against the repository tag inventory on 29 October 2026. There is no
published v0.2.2 tag. Historical dates use the tagged commits, and summaries were
curated from the changes between successive tags. No raw commit messages or
internal issue details are sent to the dashboard.

Both modals list every release with its version, date and product summary. The
latest entry starts expanded; older entries use native keyboard-operable details
with outlined chevrons. The history scrolls inside the modal.

Version 0.2.19 introduces these notices and the backfilled history. New release
entries are added at the top of the same catalog.

Version 0.2.20 (31 October 2026) adds business KPIs and homepage launch badges.
Version 0.2.21 (21 December 2026) adds website testing, one-step agent setup,
and new task guides with a bug report form.
Version 0.2.22 (22 December 2026) ships the agent skills, client guide and
/setup.md in the frontend image again.
Version 0.2.23 (22 December 2026) raises the website UAT screenshot limit to
3 MiB.
Version 0.2.24 (22 December 2026) shows website UAT step screenshots on a
stage with rail thumbnails and a full-size viewer with zoom.
Version 0.2.25 (23 December 2026) redesigns the public site, docs, legal pages
and footer, adds the Product and Agents pages, and merges overlapping MCP tools
from 78 to 62 with former names still callable.
Version 0.2.26 (23 December 2026) redesigns the signed-in app, login, signup and
customer ticket pages, moves task KPI management to Analytics, makes workspace
logos free on every plan, and adds the `support_messages.from_customer` migration.

Version 0.2.27 (23 December 2026) updates the homepage and Product page previews
to match the redesigned app. It also adds an optional site password for private
deployments, which must stay empty in production.

Version 0.2.28 (23 December 2026) makes Mokara the default for task work when the
setup command connects an agent, and documents the rule for adding it by hand.

Version 0.2.29 (23 December 2026) adds optional task sizes and start dates,
suggested due dates and a planned bar on the timeline. Agents suggest sizes and
keep task status up to date. It includes the `20261223140000_task_size_and_start`
migration.

Version 0.2.30 (23 December 2026) redesigns the What's new window and notice. A
release can have a picture in `components/changelog/release-pictures.tsx`; any
other gets a cover. Opened releases are remembered in the browser.

Version 0.2.31 (25 December 2026) adds a Christmas theme to the homepage and the
signed-in app, and gives the homepage the Analytics timeline with a short list on
phones. `lib/christmas.ts` ends the theme after January 1, 2027, Malaysia time.
The code is in `components/christmas/`.

Version 0.2.32 (26 December 2026) sets the GitHub repository limit by plan, using
the best plan among a person's workspaces. Repositories and support websites over
the limit are paused after a downgrade and restored after an upgrade, with an
hourly check on the hosted service. It includes the
`20261226100000_pause_github_repositories` and
`20261226110000_pause_support_websites` migrations.

Version 0.2.33 (26 December 2026) prepares billing for Starter and Pro, monthly
and yearly. It keeps a plan for 7 days after a failed payment, keeps each customer
to one subscription, and lets the billing page open ready for a plan change. The
app has no plan picker yet. It includes the `20261226120000_billing_interval`
migration.

Version 0.2.34 (26 December 2026) adds a plan choice to Settings, so people on
Free can buy Starter or Pro, monthly or yearly. The pricing page lists Pro and
yearly billing as available. Set the three new Stripe price settings on the backend
before deploying. It has no migration.

Version 0.2.35 (27 December 2026) gives each account one free month on its first
paid plan. The pricing page starts it, and Settings shows when it ends. It has no
migration and no new settings.

Version 0.2.36 (27 December 2026) lets files over 10 MB upload again, shows when a
canceled plan ends, and uses the reader's own day in Analytics and KPI check-ins.
Terms and Privacy now cover paid plans, files and outside services. Plans, limits
and error words move to `packages/shared`. It has no migration and no new settings.

Version 0.2.37 (27 December 2026) charges yearly plans on the day they start, at
the price of 10 months for 12, and keeps the free month for a first monthly plan.
Dates, times and status names are the same on every page.

Version 0.2.38 (27 December 2026) counts UAT screenshots in every storage total in
the admin console. It has no migration and no new settings.

Version 0.2.39 (29 December 2026) serves the agent setup command and skills from
the Mokara site and adds Antigravity to automatic setup. It follows Cursor's rename to
Grok Build and Windsurf's to Devin, which moved its settings file. The agent list
moves to `packages/shared`. It has no migration and no new settings.
