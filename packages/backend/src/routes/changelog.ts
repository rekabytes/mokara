import { Hono } from "hono";

// Curated public product copy only. Never publish incident details, credentials,
// infrastructure settings or unreleased work in this feed.
export const releases = [
  {
    version: "0.2.39",
    date: "2026-12-29",
    title: "One setup command for every agent",
    summary: "Connect every agent on your computer with one command. Antigravity is now included.",
    changes: [
      {
        title: "Antigravity sets itself up",
        body: "The setup command now connects Antigravity too, and adds the Mokara skill and the rule to use Mokara by default.",
      },
      {
        title: "Grok Build and Devin",
        body: "Cursor is now Grok Build and Windsurf is now Devin. Setup uses their new names, and saves Devin’s connection where the new app looks for it.",
      },
      {
        title: "Setup comes from Mokara",
        body: "The setup command and skills now download from the Mokara site. Copy the new command from the setup guide.",
      },
      {
        title: "Simpler UAT connection",
        body: "Connect an agent no longer asks which agent you use. One command covers them all.",
      },
    ],
  },
  {
    version: "0.2.38",
    date: "2026-12-27",
    title: "Storage totals match in the admin console",
    summary: "The admin console now counts UAT screenshots everywhere it shows storage.",
    changes: [
      {
        title: "UAT screenshots in every total",
        body: "The workspace list and overview left out UAT screenshots, so they showed less storage than the workspace page. All three now show the same number. Your own storage limit hasn’t changed.",
      },
    ],
  },
  {
    version: "0.2.37",
    date: "2026-12-27",
    title: "Yearly plans, 2 months free",
    summary: "Pay for 10 months and get 12. Monthly plans still start with a free month.",
    changes: [
      {
        title: "Yearly is 2 months free",
        body: "Starter is $40 for 12 months instead of $48. Pro is $150 instead of $180. You pay on the day you start.",
      },
      {
        title: "Monthly starts with a free month",
        body: "Your first monthly plan is still $0 for 30 days. Settings, pricing and sign-up now say what you pay today for each choice.",
      },
      {
        title: "Same names and dates on every page",
        body: "Tasks are Todo, In progress or Done everywhere, including the Analytics timeline. Dates and times read the same across tasks, files, support and settings.",
      },
    ],
  },
  {
    version: "0.2.36",
    date: "2026-12-27",
    title: "Bigger uploads work again",
    summary: "Upload files up to your plan’s limit, and see your own dates.",
    changes: [
      {
        title: "Files over 10 MB",
        body: "Files larger than 10 MB failed to upload. They now work up to your plan’s limit: 25 MB on Free, 100 MB on Starter and 250 MB on Pro.",
      },
      {
        title: "Canceled plans show their last day",
        body: "After you cancel, the Plan tab in Settings says when your plan ends and that you won’t be charged again.",
      },
      {
        title: "Analytics in your time zone",
        body: "Charts and KPI check-ins use your own day, so work done in the morning no longer shows under yesterday.",
      },
      {
        title: "Updated Terms and Privacy Policy",
        body: "Both now describe paid plans, renewals, files and the outside services Mokara uses. You can read them from the links at the bottom of the site.",
      },
    ],
  },
  {
    version: "0.2.35",
    date: "2026-12-27",
    title: "Your first month is free",
    summary: "Try Starter or Pro for 30 days before you pay.",
    changes: [
      {
        title: "Start with $0 today",
        body: "Choose Starter or Pro and add a card. You pay nothing for 30 days, then the plan’s normal price. Each account gets one free month.",
      },
      {
        title: "Cancel and pay nothing",
        body: "If you cancel before the 30 days are over, you aren’t charged. Your account moves to Free and nothing is deleted.",
      },
      {
        title: "See when it ends",
        body: "The Plan tab in Settings shows the last day of your free month and the price after it.",
      },
    ],
  },
  {
    version: "0.2.34",
    date: "2026-12-26",
    title: "Pro and yearly billing",
    summary: "Choose Starter or Pro, and pay monthly or yearly.",
    changes: [
      {
        title: "Pro is open",
        body: "Pro gives you 25 people, 10 teams, 50 GB of storage and 10 active GitHub repositories. It’s $15 a month for the whole team.",
      },
      {
        title: "Pay yearly, get two months free",
        body: "A year of Starter or Pro costs the same as ten months. Choose monthly or yearly when you upgrade.",
      },
      {
        title: "Pick your plan in Settings",
        body: "The Plan tab compares Free with the plan you choose before you pay.",
      },
    ],
  },
  {
    version: "0.2.33",
    date: "2026-12-26",
    title: "Clearer billing",
    summary: "More time to fix a failed payment, and a safer way to subscribe.",
    changes: [
      {
        title: "7 days to fix a payment",
        body: "If a payment fails, your plan stays on for 7 days. Settings shows the date and what happens after it. Nothing is deleted.",
      },
      {
        title: "One subscription per account",
        body: "If you already subscribe, Upgrade opens your billing page, so you can’t pay twice by accident.",
      },
      {
        title: "Know before you switch",
        body: "The pricing page now explains what happens to your files, people and repositories when you move to a smaller plan.",
      },
    ],
  },
  {
    version: "0.2.32",
    date: "2026-12-26",
    title: "Limits that follow your plan",
    summary:
      "GitHub repositories and support websites now follow your plan, and nothing is deleted when you change it.",
    changes: [
      {
        title: "Your best plan counts",
        body: "Your GitHub repository limit comes from the best plan among your own and the owners of your workspaces.",
      },
      {
        title: "Extras pause, not disappear",
        body: "If you move to a smaller plan, repositories and support websites over the limit are paused. Upgrade and they come back on.",
      },
      {
        title: "See what is paused",
        body: "Settings marks each one with Paused by your plan, so you know why it stopped.",
      },
    ],
  },
  {
    version: "0.2.31",
    date: "2026-12-25",
    title: "Merry Christmas from Mokara",
    summary:
      "Mokara is dressed for Christmas until January 1, and the homepage has a new timeline.",
    changes: [
      {
        title: "Light up your tasks",
        body: "A string of lights hangs beside the Tasks title. More of them come on as you finish tasks, and they all light up when nothing is left.",
      },
      {
        title: "A knitted background",
        body: "The sidebar and the homepage have a Christmas pattern. It goes away by itself after January 1.",
      },
      {
        title: "A new timeline on the homepage",
        body: "It now looks like the one in Analytics. On a phone it is a short list that says when each task is due.",
      },
    ],
  },
  {
    version: "0.2.30",
    date: "2026-12-23",
    title: "A better way to see what's new",
    summary: "The What's new window has a new design, and it shows which updates you haven't read.",
    changes: [
      {
        title: "Every update in one list",
        body: "Updates are grouped by month. Pick one to read it beside the list, or on a phone, open All updates to switch.",
      },
      {
        title: "Know what you missed",
        body: "A dot marks each update you haven't opened, and the notice says how many more there are.",
      },
    ],
  },
  {
    version: "0.2.29",
    date: "2026-12-23",
    title: "Plan tasks with a size and a start date",
    summary: "Say how big a task is and Mokara suggests when it should be done.",
    changes: [
      {
        title: "Sizes from a few hours to 2 weeks",
        body: "Pick a size on the slider to get a due date that skips weekends. Add a start date to plan work for later. Both are optional.",
      },
      {
        title: "Your agent plans and tracks its work",
        body: "Agents suggest a size and say why. They mark a task In progress when they start, ask before moving a deadline and mark it Done when the work is checked.",
      },
      {
        title: "A clearer timeline",
        body: "A pale bar shows the plan and a purple bar shows when the work really started.",
      },
    ],
  },
  {
    version: "0.2.28",
    date: "2026-12-23",
    title: "Make Mokara your agent's default",
    summary: "One short rule tells your coding agent to use Mokara for task work in every project.",
    changes: [
      {
        title: "A rule for your agent",
        body: "The agent guide in the docs has the rule to use and shows where it goes for each supported agent.",
      },
      {
        title: "You stay in control",
        body: "The rule tells agents not to create or change anything in Mokara unless you ask, and you can remove it at any time.",
      },
    ],
  },
  {
    version: "0.2.27",
    date: "2026-12-23",
    title: "See the new workspace before you sign up",
    summary: "The homepage and Product page now show Mokara as it looks today.",
    changes: [
      {
        title: "Try the app on the Product page",
        body: "Open Tasks, mDrive, Support, Analytics, UAT and Team in a working example, and pick a task to see its details.",
      },
      {
        title: "Updated homepage",
        body: "The examples of tasks, website tests and the timeline now match the workspace you get after signing in.",
      },
    ],
  },
  {
    version: "0.2.26",
    date: "2026-12-23",
    title: "A new design for your workspace",
    summary:
      "Every page you use after signing in has a new design, and so do login, signup and support tickets.",
    changes: [
      {
        title: "Redesigned workspace",
        body: "Tasks, mDrive, Support, Analytics, UAT, Team and Settings now share one layout. Open an item and its details appear beside the list.",
      },
      {
        title: "Clearer support tickets",
        body: "Customers get a new ticket form, and a ticket page that shows its progress and whose turn it is to reply.",
      },
      {
        title: "KPIs in one place",
        body: "Create, rename and delete task-based KPIs in Analytics, under KPIs.",
      },
      {
        title: "Workspace logos on every plan",
        body: "Any workspace can now have its own logo, including on the Free plan. A new logo shows straight away.",
      },
      {
        title: "Back to the page you wanted",
        body: "When your session expires, logging back in now takes you to the page you were opening.",
      },
    ],
  },
  {
    version: "0.2.25",
    date: "2026-12-23",
    title: "A new look and simpler agent tools",
    summary:
      "Mokara's public pages have a new design, and connected agents have fewer tools to choose from.",
    changes: [
      {
        title: "Redesigned website",
        body: "The homepage, pricing, documentation and legal pages now share one design. New Product and Agents pages show how Mokara works for your team and your coding agents.",
      },
      {
        title: "Fewer, clearer agent tools",
        body: "Tools that did similar jobs are now combined, so agents have 62 to choose from instead of 78. Agents you have already connected keep working.",
      },
    ],
  },
  {
    version: "0.2.24",
    date: "2026-12-22",
    title: "Easier to read test screenshots",
    summary: "Step screenshots are easier to scan, and you can open them full size.",
    changes: [
      {
        title: "Screenshot viewer",
        body: "Each step in a website test now shows a small preview, and its screenshot sits beside the expected result. Open it full size to zoom in to 100% or 200% and move between steps with the arrow keys.",
      },
    ],
  },
  {
    version: "0.2.23",
    date: "2026-12-22",
    title: "Sharper website test screenshots",
    summary: "Agents can send full-resolution screenshots of each test step.",
    changes: [
      {
        title: "Larger screenshots",
        body: "Website test screenshots can now be up to 3 MB, so agents send the full page view at its real size and details stay readable when you open them.",
      },
    ],
  },
  {
    version: "0.2.22",
    date: "2026-12-22",
    title: "Agent setup files are back",
    summary: "The agent skills and setup guide now load on every Mokara server.",
    changes: [
      {
        title: "Agent skills and setup",
        body: "The Mokara and website testing skills, the setup instructions and the agent guide now open instead of showing a missing page, so agents can install them.",
      },
    ],
  },
  {
    version: "0.2.21",
    date: "2026-12-21",
    title: "Website testing and one-step agent setup",
    summary: "Let your agent test your website, and connect every local agent at once.",
    changes: [
      {
        title: "Website testing",
        body: "Write test flows as steps a teammate could follow. Your agent runs them in its own browser and reports each step back with screenshots, so you can see where a flow failed and re-run it from that step.",
      },
      {
        title: "Set up every agent with one approval",
        body: "Ask your agent to set up Mokara. You approve once in the browser and every agent on your computer is connected.",
      },
      {
        title: "Guides and bug reports",
        body: "New guides explain task shortcuts and Markdown formatting, and a simple form helps you report a bug.",
      },
    ],
  },
  {
    version: "0.2.20",
    date: "2026-10-31",
    title: "Business KPIs",
    summary: "Track the numbers that matter to your business next to your tasks.",
    changes: [
      {
        title: "Business KPIs",
        body: "Set goals for the numbers you track, pick a reporting period and follow progress. Agents can read and update KPIs too.",
      },
      {
        title: "A refreshed homepage",
        body: "The homepage shows launch badges with smoother motion.",
      },
    ],
  },
  {
    version: "0.2.19",
    date: "2026-10-29",
    title: "What's new, all in one place",
    summary: "Browse Mokara releases without leaving your workspace.",
    changes: [
      {
        title: "Release history",
        body: "Find release versions, dates and highlights in the changelog. Expand any older entry to read its updates.",
      },
      {
        title: "A quieter update notice",
        body: "A small corner notice opens the full changelog. Close it with X or let it hide after 30 seconds. What's new stays available whenever you want to return.",
      },
    ],
  },
  {
    version: "0.2.18",
    date: "2026-10-29",
    title: "More control over agent work and customer support",
    summary:
      "Hand tasks to your agent when you are ready, and make your support form feel like your business.",
    changes: [
      {
        title: "Ready for agent",
        body: "Choose which tasks an agent can pick up. Follow its progress, review results and request cancellation from task details. Existing tasks stay Not ready until you choose otherwise.",
      },
      {
        title: "Guided support setup",
        body: "Follow the website setup guide, choose your brand accent and button text color, and preview the customer form before embedding it.",
      },
      {
        title: "Clearer support controls",
        body: "Dropdowns and expandable website details now use consistent chevrons.",
      },
    ],
  },
  {
    version: "0.2.17",
    date: "2026-10-20",
    title: "Support tickets on your website",
    summary: "Embed a support ticket form and receive customer requests in Mokara.",
    changes: [
      {
        title: "Your business, your requests",
        body: "Support emails use a branded sender name. AI connections follow your active GitHub repositories.",
      },
    ],
  },
  {
    version: "0.2.16",
    date: "2026-10-16",
    title: "Clearer analytics history",
    summary: "Reopened tasks count as unfinished work in analytics.",
    changes: [
      {
        title: "Contributing to Mokara",
        body: "The contributor guide explains the testing workflow.",
      },
    ],
  },
  {
    version: "0.2.15",
    date: "2026-10-16",
    title: "Account and workspace improvements",
    summary: "Sign-in, uploads and busy workspaces receive reliability improvements.",
    changes: [
      {
        title: "Clearer account controls",
        body: "Password guidance and account settings are more consistent.",
      },
    ],
  },
  {
    version: "0.2.14",
    date: "2026-10-15",
    title: "More reliable GitHub completion",
    summary: "Linked tasks can complete when a pull request merges into a development branch.",
    changes: [
      {
        title: "Shared-link previews",
        body: "Social preview image information has been updated for shared links.",
      },
    ],
  },
  {
    version: "0.2.13",
    date: "2026-10-15",
    title: "Markdown in task descriptions",
    summary: "Headings, lists and other Markdown styling make task details easier to read.",
    changes: [
      {
        title: "Smoother everyday work",
        body: "Task drawer scrolling is refined, and GitHub connections renew access more reliably.",
      },
    ],
  },
  {
    version: "0.2.12",
    date: "2026-10-15",
    title: "A new Mokara mark",
    summary: "The interlocking M becomes Mokara’s logo.",
    changes: [
      {
        title: "Consistent branding",
        body: "The updated mark appears on the homepage and browser icons.",
      },
    ],
  },
  {
    version: "0.2.11",
    date: "2026-10-15",
    title: "Find the self-hosted project",
    summary: "A GitHub link on the pricing page points to the Mokara project.",
    changes: [
      {
        title: "Clearer setup guidance",
        body: "Updated examples help people configure their own installation.",
      },
    ],
  },
  {
    version: "0.2.10",
    date: "2026-10-14",
    title: "Shared people capacity",
    summary: "Paid plans share their people allowance across the account’s owned workspaces.",
    changes: [
      {
        title: "Easier account support",
        body: "Operators can see workspace membership and invitation history together.",
      },
    ],
  },
  {
    version: "0.2.9",
    date: "2026-10-14",
    title: "mDrive for your AI agent",
    summary: "Let an authorized agent read and upload workspace files.",
    changes: [
      {
        title: "Work with documents",
        body: "Agents can access supported PDF and image content through their approved connection.",
      },
    ],
  },
  {
    version: "0.2.8",
    date: "2026-10-14",
    title: "Meet mDrive",
    summary: "Keep workspace files and folders together in a shared team drive.",
    changes: [
      {
        title: "Manage your files",
        body: "Upload, preview, organize and restore files. Task and comment images have a 3 MB per-file limit.",
      },
    ],
  },
  {
    version: "0.2.7",
    date: "2026-10-14",
    title: "Better on smaller screens",
    summary: "Dashboard layouts and touch controls work more comfortably on mobile.",
    changes: [
      {
        title: "Shared storage allowance",
        body: "Storage is shared across all workspaces owned by an account.",
      },
    ],
  },
  {
    version: "0.2.6",
    date: "2026-10-13",
    title: "Clearer connection settings",
    summary: "Browse and filter GitHub repositories and AI connections in Settings.",
    changes: [
      {
        title: "A new homepage layout",
        body: "Interactive examples show how team work and agent workflows fit together.",
      },
    ],
  },
  {
    version: "0.2.5",
    date: "2026-10-13",
    title: "A skill for your AI agent",
    summary: "Install the Mokara skill to help an agent understand common workflows.",
    changes: [
      {
        title: "Clearer GitHub workflows",
        body: "The tool guide explains task creation and linked GitHub issues.",
      },
    ],
  },
  {
    version: "0.2.4",
    date: "2026-10-13",
    title: "Your agent can help with the work",
    summary: "Approve write access so your agent can create and update tasks.",
    changes: [
      {
        title: "You choose the access",
        body: "Connections keep their existing permissions until you explicitly approve more.",
      },
    ],
  },
  {
    version: "0.2.3",
    date: "2026-10-13",
    title: "Connect an AI agent",
    summary: "Connect a compatible agent to Mokara with read access to approved workspaces.",
    changes: [
      {
        title: "Connection guides",
        body: "Find setup instructions and permission guidance in the documentation.",
      },
    ],
  },
  {
    version: "0.2.1",
    date: "2026-10-11",
    title: "More ways to sign in",
    summary: "Sign in with Google or GitHub and claim your username later in Settings.",
    changes: [
      {
        title: "Clearer administration",
        body: "The operator console adds account, workspace and billing views with consistent controls.",
      },
    ],
  },
  {
    version: "0.2.0",
    date: "2026-10-10",
    title: "GitHub meets your task board",
    summary: "Choose active repositories and keep linked task and issue statuses in sync.",
    changes: [
      {
        title: "A refreshed introduction",
        body: "The homepage and pricing pages share a clearer product story.",
      },
    ],
  },
  {
    version: "0.1.9",
    date: "2026-09-30",
    title: "Tidier analytics scrolling",
    summary: "Long progress lists stay within their analytics panels.",
    changes: [
      {
        title: "Easier browsing",
        body: "Scroll through progress without stretching the surrounding page.",
      },
    ],
  },
  {
    version: "0.1.8",
    date: "2026-09-11",
    title: "A guided first visit",
    summary: "A walkthrough introduces the workspace and its everyday controls.",
    changes: [
      {
        title: "Smoother onboarding",
        body: "Follow the tour at your own pace, with more reliable task creation on the board.",
      },
    ],
  },
  {
    version: "0.1.7",
    date: "2026-09-09",
    title: "More consistent plan access",
    summary: "Paid features reflect the access assigned to your account.",
    changes: [
      {
        title: "Clearer billing",
        body: "Operator-provided access is kept distinct from a paid subscription.",
      },
    ],
  },
  {
    version: "0.1.6",
    date: "2026-09-09",
    title: "Mokara administration",
    summary: "A dedicated console helps operators support accounts.",
    changes: [
      { title: "Account support", body: "Operators can find users and manage plan access." },
    ],
  },
  {
    version: "0.1.5",
    date: "2026-09-08",
    title: "Live task updates",
    summary: "See task board changes as your team works.",
    changes: [
      {
        title: "Plans and pricing",
        body: "Browse the public pricing page and view your plan in Settings.",
      },
    ],
  },
  {
    version: "0.1.4",
    date: "2026-09-07",
    title: "Smoother task creation",
    summary: "Create a task even when your current filters show an empty list.",
    changes: [
      { title: "Readable descriptions", body: "Task descriptions retain their line breaks." },
    ],
  },
  {
    version: "0.1.3",
    date: "2026-09-07",
    title: "Starter billing",
    summary: "Choose Starter and manage your subscription from Mokara.",
    changes: [
      {
        title: "Subscription management",
        body: "Open checkout and manage your plan from the billing settings.",
      },
    ],
  },
  {
    version: "0.1.2",
    date: "2026-09-04",
    title: "Notifications and account settings",
    summary: "Keep up with team activity and manage your account from Settings.",
    changes: [
      {
        title: "Your work at a glance",
        body: "Task assignment, notifications and a refreshed analytics view make it easier to follow progress.",
      },
    ],
  },
  {
    version: "0.1.1",
    date: "2026-09-04",
    title: "A new front door for Mokara",
    summary: "A refreshed homepage introduces the workspace.",
    changes: [
      {
        title: "Helpful information",
        body: "Privacy, terms and cookie information are available from the site.",
      },
    ],
  },
  {
    version: "0.1.0",
    date: "2026-09-04",
    title: "The first Mokara workspace",
    summary: "A shared place to organize tasks and work with your team.",
    changes: [
      { title: "Tasks and teams", body: "Create tasks, invite teammates and keep work together." },
    ],
  },
];

export const changelogRoutes = new Hono();
changelogRoutes.get("/", (c) => {
  c.header("Cache-Control", "no-store");
  return c.json({ releases });
});
