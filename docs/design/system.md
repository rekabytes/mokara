# Mokara Design System

The single source of truth for styling on the frontend. All tokens live in
[`packages/frontend/app/globals.css`](../packages/frontend/app/globals.css) in
the Tailwind v4 `@theme` block. Use these names everywhere — never invent a
one-off hex, shadow, or radius in a component.

> **Stack:** Tailwind v4 (no `tailwind.config.*`) + the small set of `@utility`
> recipes in `globals.css`. Don't reach for inline styles or CSS modules.

---

> **Signed-in app:** the values below are the `@theme` defaults. The app
> replaces many of them on `body:has(:is(.app-shell, .app-boot))` in
> `globals.css`; see §1.1. The token names stay the same, so utilities and
> recipes work in both places.

## 1 · Color tokens

All names are auto-registered as Tailwind utilities: `bg-{name}`, `text-{name}`,
`border-{name}`, etc.

### Surface & border

| Token           | Value                    | Use for                                        |
| --------------- | ------------------------ | ---------------------------------------------- |
| `surface`       | `rgba(255,255,255,0.72)` | Translucent glass panels (cards, sidebar)      |
| `surface-2`     | `rgba(255,255,255,0.55)` | Hover state of glass surfaces                  |
| `surface-solid` | `#ffffff`                | Active nav item, opaque chip                   |
| `border-soft`   | `rgba(15,23,42,0.07)`    | Default hairline borders                       |
| `border-strong` | `rgba(15,23,42,0.13)`    | Ghost button border, hover border, ring shadow |

### Text

| Token       | Value     | Use for                              |
| ----------- | --------- | ------------------------------------ |
| `ink`       | `#0f172a` | Body text, headings                  |
| `ink-muted` | `#64748b` | Secondary text, labels, placeholders |
| `ink-faint` | `#94a3b8` | Hints, timestamps, disabled-adjacent |

### Accent (indigo)

| Token          | Value                   | Use for                       |
| -------------- | ----------------------- | ----------------------------- |
| `accent`       | `#6366f1`               | Primary buttons, active links |
| `accent-hover` | `#5457e5`               | Primary button hover          |
| `accent-soft`  | `rgba(99,102,241,0.12)` | Tints, chips, focus rings     |

### Status

| Token           | Value                   | Use for                            |
| --------------- | ----------------------- | ---------------------------------- |
| `danger`        | `#ef4444`               | Destructive icon/button text       |
| `danger-soft`   | `rgba(239,68,68,0.1)`   | Danger hover background            |
| `danger-border` | `rgba(239,68,68,0.2)`   | Alert border, danger-button border |
| `danger-ink`    | `#b91c1c`               | Alert text                         |
| `success`       | `#15803d`               | "Done" pill text                   |
| `success-soft`  | `rgba(34,197,94,0.14)`  | "Done" pill bg                     |
| `warning`       | `#a16207`               | "Todo" pill text                   |
| `warning-soft`  | `rgba(234,179,8,0.16)`  | "Todo" pill bg                     |
| `progress`      | `#4f46e5`               | "In progress" + "owner" pill text  |
| `progress-soft` | `rgba(99,102,241,0.14)` | "In progress" + "owner" pill bg    |

### Priority & pills

| Token         | Value                    | Use for                 |
| ------------- | ------------------------ | ----------------------- |
| `prio-high`   | `#f43f5e`                | High priority (red)     |
| `prio-medium` | `#f59e0b`                | Medium priority (amber) |
| `prio-low`    | `#94a3b8`                | Low priority (gray)     |
| `pill-bg`     | `rgba(148,163,184,0.16)` | Default pill background |

### 1.1 · Signed-in app

Scoped to `<body>`, because menus and dialogs are portalled there and need the
same values as the page.

| Token                      | Value                   | Use for                                      |
| -------------------------- | ----------------------- | -------------------------------------------- |
| `accent`                   | `#4f46e5`               | Sidebar and page background, primary buttons |
| `accent-ink`               | `#3730a3`               | Text on `accent-soft` and on white buttons   |
| `ink` · `ink-muted`        | `#14122b` · `#56546f`   | Text                                         |
| `ink-faint`                | `#6b6a84`               | Dates, labels, placeholders                  |
| `mist`                     | `#eff0fe`               | Selected row, open menu, hover on white      |
| `side`                     | `#f8f8fd`               | Task panel and form footer                   |
| `rail-ink` · `rail-shade`  | `#eceaff` · translucent | Sidebar text, and its hover and open states  |
| `control`                  | `#8e8da6`               | Outline of an empty checkbox or switch       |
| `prio` · `in-progress`     | `#4a4868` · `#c27a10`   | Priority bars, the In progress mark          |
| `scrim`                    | `rgba(28,20,104,0.5)`   | Behind dialogs                               |
| `shadow-menu/sheet/dialog` | see `globals.css`       | Menus, the white sheet, dialogs              |

---

## 2 · Radius

| Token         | Value   | Use for                                    |
| ------------- | ------- | ------------------------------------------ |
| `radius-card` | `18px`  | Cards, panels, glass surfaces              |
| `radius-btn`  | `11px`  | Buttons, fields, segmented controls        |
| `radius-icon` | `10px`  | Icon buttons, nav items, segmented buttons |
| `radius-pill` | `999px` | Pills, chips, avatars, badges              |

---

## 3 · Shadow

| Token           | Value                                                            | Use for                   |
| --------------- | ---------------------------------------------------------------- | ------------------------- |
| `shadow-xs`     | `0 1px 2px rgba(15,23,42,0.04)`                                  | Small chips               |
| `shadow-card`   | `0 1px 3px rgba(15,23,42,0.05), 0 10px 30px rgba(15,23,42,0.06)` | Default card / panel lift |
| `shadow-lift`   | `0 4px 12px rgba(15,23,42,0.06), 0 24px 48px rgba(15,23,42,0.1)` | Row hover lift, modal     |
| `shadow-accent` | `0 4px 14px rgba(99,102,241,0.32)`                               | Primary button glow       |
| `shadow-toggle` | `0 1px 3px rgba(15,23,42,0.1)`                                   | Active segmented chip     |

---

## 4 · Glass + motion

```css
--blur-glass: saturate(180%) blur(22px);
--ease-snap: cubic-bezier(0.22, 1, 0.36, 1);
```

- Apply `--blur-glass` via the `glass-blur` utility (see §6).
- All hover/transition timings: `0.14–0.18s` with `--ease-snap`.

---

## 5 · Spacing scale

Tailwind v4 defaults apply (4px grid via `--spacing: 0.25rem`). Use the
canonical class names — no arbitrary values unless genuinely needed.

| Class   | Value | Typical use                    |
| ------- | ----- | ------------------------------ |
| `gap-1` | 4px   | Tight icon/text gap            |
| `gap-2` | 8px   | Button row, inline form fields |
| `gap-3` | 12px  | Inline form rows               |
| `gap-4` | 16px  | Section gap, form spacing      |
| `gap-6` | 24px  | Page-level section spacing     |
| `gap-9` | 36px  | Page hero → body               |

### Page padding

`.app-page` in `app/(app)/shell.css` sets the gutter: 32px on desktop, 16px at
800px and below. Tasks, mDrive, Support, Analytics, UAT, Team and Settings fill the sheet (`.work-page`) and set their own
padding.

---

## 6 · Component recipes

All defined in `globals.css` as `@utility` blocks. Use the class names directly
in JSX.

### Button

```html
<button class="btn-base btn-primary">Save</button>
<button class="btn-base btn-ghost btn-small">Cancel</button>
<button class="btn-base btn-ghost btn-danger">Delete</button>
```

| Utility       | Adds                                                                           |
| ------------- | ------------------------------------------------------------------------------ |
| `btn-base`    | Size, padding, transitions, disabled state (opacity 0.45 + cursor not-allowed) |
| `btn-primary` | Accent bg, accent shadow, hover darkens + lifts 1px                            |
| `btn-ghost`   | Transparent bg, muted text, strong-border; hover lightens                      |
| `btn-danger`  | Red text + red border (pairs with `btn-ghost`)                                 |
| `btn-small`   | Padding `0.45rem 0.75rem`, font `0.82rem`                                      |

Buttons are never used bare — always pair `btn-base` with one color variant.

### Card / Panel

```html
<div class="card">…</div>
<!-- glass -->
<div class="panel-card">…</div>
<!-- same but no backdrop blur -->
```

Both apply `--radius-card`, `--shadow-card`, `--color-surface`, and
`--color-border-soft`. Use `card` for floating elements (login card, task
composer), `panel-card` for sticky panels.

### Field

```html
<input class="field" />
```

Defines padding, surface-2 background, border-soft, border-radius btn. Focus
state is set globally in `@layer base` (accent border + 4px accent-soft ring).

### Pill

```html
<span class="pill">member</span> <span class="pill bg-progress-soft text-progress">owner</span>
```

Default `pill` is `pill-bg` + `ink-muted` text. Override bg/text for status
variants.

### Badge

```html
<span class="badge">3</span> <span class="badge subtle">3/3</span>
```

`badge` = accent bg + white text. `badge subtle` = accent-soft bg + accent text.

### Glass blur

```html
<aside class="glass-blur">…</aside>
```

Standalone `backdrop-filter` for cases that aren't a card.

---

## 7 · Typography

| Element                | Style                                                                           |
| ---------------------- | ------------------------------------------------------------------------------- |
| Page title (`<h1>`)    | Set by `.page-header` in `app/(app)/shell.css`; use `components/PageHeader.tsx` |
| Section title (`<h2>`) | `1rem` · `font-bold` · `tracking-[-0.01em]`                                     |
| Body                   | `0.95rem` · `font-medium`                                                       |
| Small / hint           | `0.78rem` · `font-semibold` · uppercase + `tracking-[0.06em]` for labels        |
| Eyebrow                | `0.78rem` · `font-semibold` · uppercase · `ink-faint` · `tracking-[0.08em]`     |

The app uses Instrument Sans throughout.

---

## 8 · State conventions

- **Hover on row** → `bg-surface-2`, action icons fade in via `opacity-0 group-hover:opacity-100`.
- **Hover on card / row lift** → `-translate-y-[2px]` + `shadow-lift` + `border-strong`.
- **Disabled button** → handled inside `btn-base` (`:disabled` selector). Don't add manual `opacity-45` outside the button utilities.
- **Focused input** → handled globally in `@layer base` (accent ring).
- **Selected nav link** → white row with accent text (`.rail-*` in `shell.css`).
- **Expand/collapse** → a chevron, never the browser's default triangle.

---

## 9 · Established page patterns

### Tasks (`app/(app)/tasks/`)

- **Header:** page name, open count, bell, New task.
- **Tools row:** `Active · Today · This week · Done`, then `Sort by`.
- **Groups:** chevron, name, count.
- **Rows:** `checkbox · title · project · assignee · priority bars · date`. Clicking a row opens the task panel; on phones the project and date move under the title.
- **Task panel:** docks beside the list, floats over it at 1100px and below, and fills the screen on phones.
- **Property menus:** `property-menus.tsx` is used by both the panel (`look="row"`) and the New task form (`look="chip"`). They are popovers on desktop and bottom sheets on phones.

### mDrive (`app/(app)/files/`)

- **Header:** page name, bell, New folder, Upload files (icons only on phones, hidden in Trash).
- **Tools row:** `Files · Trash`, search, type, sort, list or grid. On phones search and type take a second line.
- **Path:** shown only inside a folder, with chevrons between names.
- **Rows:** `thumbnail · name · added by · size or item count · date · …`, folders first.
- **File panel:** same place and behavior as the task panel. Full size opens over the window on a dark ground.
- **Line under the list:** counts, and the owner's storage, which opens a breakdown.

### Support (`app/(app)/support/`)

- **Header:** page name, open count, bell, Add website (owner only; icon on phones).
- **Tools row:** `Inbox · Resolved · Websites`, search, and a website filter once there are two websites.
- **Inbox groups:** Open, In progress, Waiting for customer. Resolved is one plain list.
- **Rows:** `initial · customer · subject and first words · assignee · priority bars · age`. In a narrow list the customer moves under the subject.
- **Ticket panel:** details list, conversation, then the reply box, which stays at the bottom. Customer messages are white, team replies `accent-soft`, notes amber with a **Note** tag.
- **Website editor:** form on the left, the real customer card as a live preview on the right.

### Analytics (`app/(app)/analytics/`)

- **Tools row:** `Overview · Timeline · KPIs`, with the period menu on Overview and the date controls on Timeline.
- **Overview:** one large number, three small ones, the activity chart, then tasks that need attention beside today's totals.
- **Activity chart:** new tasks `#b5b4ca`, finished tasks `accent`, one axis. Pointer or arrow keys show a day's numbers, and the same data is available as a table.
- **Timeline:** groups run Late, In progress, Not started, Finished. The key under it explains every mark and wraps when it doesn't fit.
- **KPIs:** Results you record, then Progress from tasks. A row opens the KPI in the side panel, where check-ins and changes live.

### UAT (`app/(app)/uat/`)

- The app says **test**, never "flow". `flow` stays in the API, the database and MCP tool names.
- **Tools row:** `All · Failing · Passing · Not run` and search.
- **Rows:** grouped by website: `result mark · name and ID · one bar per step · result · age`.
- **Test page:** run menu, result box, then the steps. The chosen step opens beside them with what was expected, what happened and the screenshot.
- **Result colors:** passed `success`, failed `danger`, blocked `warning`, always with a mark and a word.
- **Full-size viewer:** over the window on a dark ground: Fit, 100%, 200%, arrow keys between steps.

### Team (`app/(app)/teams/[id]/`)

- **Header:** logo, team name, bell, `…` for the logo and leaving, then Invite or New project.
- **People:** `initial · name and username · open tasks · role · joined`, then who is invited. The line under the list shows places used; its menu explains whose plan pays for them.
- **Projects:** grouped Team, Yours, then one group per teammate. Archived ones are folded at the end.
- KPIs are not here. Create them under Analytics.

### Settings (`app/(app)/settings/`)

- **Tools row:** `Profile · Sign-in · Plan · GitHub · Agents`. The tab is in the address (`/settings#plan`), so link to the tab you mean.
- Profile and Sign-in use a title on the left and the controls on the right. A form saves with its own button; switches save at once.
- **Plan:** numbers come from the billing API. Prices and perks sit in `billing-copy.ts` and have to match the pricing page.
- An agent opens in the side panel with everything it is allowed to do.

### Customer support pages (`app/ticket-form`, `app/support-ticket`)

- One card, `components/support/TicketCard.tsx` with `ticket-card.css` (`.ct-*`). The band uses the website's color; Mokara appears only as "Powered by Mokara".
- `supportTheme` in `lib/support-model.ts` sets `--ct-brand`, `--ct-on-brand` and `--ct-link`. Never put the brand color on small text directly: `--ct-link` is the version that stays readable on white.
- The form asks one thing at a time: topic, details, contact. Errors sit under their field and take focus.
- The private ticket page shows `Received · In progress · Resolved`, whose turn it is, the conversation, and files.

### List-and-panel pages (`app/(app)/work.css`)

- Tasks, mDrive, Support, Analytics, UAT, Team and Settings share `.work-*` for the layout, `.app-props` for the details list, `.app-meter`, and `.app-dialog` for small questions.
- Menus are `components/PropertyMenu.tsx`: one choice (`MenuItem`) or commands (`MenuAction`).
- Confirmations name the item, say what happens, and put focus on Cancel (`components/ConfirmDialog.tsx`).
- Lists of people, projects, devices and agents use `.work-rows` with `.work-row`; `--cols` sets the columns and `--line` where the hairline starts.
- `components/TeamTile.tsx` is the one workspace mark: the logo, or the first letter.

### Auth pages (`app/login`, `app/signup`)

```html
<main class="grid min-h-screen place-items-center px-5 py-8">
  <div class="card w-full max-w-[420px] px-7 pt-8 pb-7 text-center">…</div>
</main>
```

- Centered, max-width 420px, generous vertical padding.
- Brand pill at top, then title + subtitle, then form fields, then full-width `btn-primary`, then footer link.

### App shell (`components/AppShell.tsx`, `app/(app)/shell.css`)

- An indigo page with the sidebar on it, and a white sheet (`.app-main`) that scrolls on its own.
- The sidebar has the brand, the workspace switcher, navigation, and the account menu (Settings, What's new, Log out).
- At 800px and below the sheet fills the screen and the sidebar slides in from the left.

---

## 10 · Conventions to avoid

- ❌ Hard-coded hex colors (`#6366f1`, `#0f172a`, …) — use the token names.
- ❌ Custom shadow strings — use `--shadow-*` tokens.
- ❌ `style={{ … }}` for layout/spacing. A route may own one stylesheet for a dense screen (`tasks.css`, `files.css`); everything else uses utilities.
- ❌ `max-w-[1100px]` on `main` — was removed intentionally to let content fill the column.
