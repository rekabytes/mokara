import type { SiteProject } from "@/components/site/SiteApp";
import type { SitePriority, SiteStatus } from "@/components/site/SiteMarks";

export type TaskFilter = "active" | "today" | "week" | "done";
export type ExampleTask = {
  id: string;
  title: string;
  priority: SitePriority;
  status: "todo" | "going" | "done";
  project: SiteProject;
  due: string;
  dueLong: string;
  assignee: string;
  description: string;
  checklist: [title: string, done: boolean][];
  comment: [author: string, text: string];
};

/** Invented work for a made-up studio; nothing here comes from a real workspace. */
export const EXAMPLE_TASKS: ExampleTask[] = [
  {
    id: "6A4973",
    title: "Fix flaky E2E suite on CI",
    priority: "high",
    status: "todo",
    project: "mobile",
    due: "1 day late",
    dueLong: "Dec 22",
    assignee: "Jonas Weber",
    description: "Three tests fail about once in ten runs. Find out why before we add more.",
    checklist: [
      ["List the failing tests", true],
      ["Run each one 50 times", false],
      ["Fix or remove them", false],
    ],
    comment: ["Mira Tan", "The login test is the worst one. I’d start there."],
  },
  {
    id: "5E7108",
    title: "Write onboarding emails",
    priority: "low",
    status: "todo",
    project: "brand",
    due: "Dec 31",
    dueLong: "Dec 31",
    assignee: "Mira Tan",
    description: "Three short emails for the first week. One idea in each.",
    checklist: [
      ["Welcome", true],
      ["First project", true],
      ["Invite your team", false],
    ],
    comment: ["Jonas Weber", "Can the second one show a real project?"],
  },
  {
    id: "E0FF11",
    title: "Spike: local-first sync",
    priority: "medium",
    status: "todo",
    project: "mobile",
    due: "Jan 3",
    dueLong: "Jan 3",
    assignee: "Jonas Weber",
    description: "Two days to learn whether this is worth building.",
    checklist: [
      ["Try it on one screen", false],
      ["Write up what broke", false],
    ],
    comment: ["Mira Tan", "Stop at two days, even if it’s going well."],
  },
  {
    id: "BF851C",
    title: "Audit design tokens",
    priority: "high",
    status: "going",
    project: "website",
    due: "Today",
    dueLong: "Today, Dec 23",
    assignee: "Mira Tan",
    description: "Walk every screen and list the colors that don’t match the design system.",
    checklist: [
      ["List hardcoded colors", true],
      ["Check spacing and radii", false],
      ["Map each value to a token", false],
    ],
    comment: ["Jonas Weber", "Colors are consistent. Spacing still needs work."],
  },
  {
    id: "91C2D7",
    title: "Review the welcome screen",
    priority: "medium",
    status: "going",
    project: "onboarding",
    due: "Tomorrow",
    dueLong: "Tomorrow, Dec 24",
    assignee: "Jonas Weber",
    description: "Read it as someone who has never seen Mokara.",
    checklist: [
      ["Read the copy aloud", true],
      ["Check it on a phone", false],
    ],
    comment: ["Mira Tan", "The second line is still too long for me."],
  },
  {
    id: "C10B52",
    title: "Ship color tokens v2",
    priority: "medium",
    status: "done",
    project: "website",
    due: "Dec 18",
    dueLong: "Dec 18",
    assignee: "Mira Tan",
    description: "Replace the old palette everywhere.",
    checklist: [
      ["Update the tokens", true],
      ["Check contrast", true],
    ],
    comment: ["Jonas Weber", "Looks right on my side."],
  },
  {
    id: "4D7F0A",
    title: "Update pricing page copy",
    priority: "low",
    status: "done",
    project: "brand",
    due: "Dec 20",
    dueLong: "Dec 20",
    assignee: "Jonas Weber",
    description: "Say what each plan costs in one line.",
    checklist: [
      ["Draft", true],
      ["Review with Mira", true],
    ],
    comment: ["Mira Tan", "Much clearer."],
  },
];

/** `kind` is empty for a folder. */
export const EXAMPLE_FILES = [
  { kind: "", name: "Brand", by: "Mira Tan", size: "12 items", date: "Dec 17" },
  { kind: "", name: "Contracts", by: "Jonas Weber", size: "4 items", date: "Dec 11" },
  { kind: "PDF", name: "brand-guide.pdf", by: "Mira Tan", size: "4.2 MB", date: "Dec 23" },
  { kind: "IMG", name: "homepage-draft.png", by: "Jonas Weber", size: "1.8 MB", date: "Dec 22" },
  { kind: "PDF", name: "token-inventory.pdf", by: "Jonas Weber", size: "640 KB", date: "Dec 21" },
  { kind: "IMG", name: "welcome-screen.png", by: "Siti Rahman", size: "920 KB", date: "Dec 19" },
  { kind: "PDF", name: "launch-plan.pdf", by: "Mira Tan", size: "1.1 MB", date: "Dec 16" },
];

type Ticket = {
  customer: string;
  title: string;
  assignee?: string;
  priority: SitePriority;
  age: string;
};
export const EXAMPLE_TICKETS: { title: string; tickets: Ticket[] }[] = [
  {
    title: "Open",
    tickets: [
      {
        customer: "Nurul Aina",
        title: "I can’t download my invoice",
        priority: "high",
        age: "12m",
      },
      {
        customer: "Priya Raman",
        title: "Change the name on my account",
        assignee: "Mira Tan",
        priority: "medium",
        age: "2h",
      },
      { customer: "Sam Whitfield", title: "Do you ship to Sabah?", priority: "low", age: "5h" },
    ],
  },
  {
    title: "In progress",
    tickets: [
      {
        customer: "Tomas Berg",
        title: "Order email arrives twice",
        assignee: "Jonas Weber",
        priority: "medium",
        age: "Yesterday",
      },
    ],
  },
  {
    title: "Waiting for customer",
    tickets: [
      {
        customer: "Grace Lim",
        title: "Refund for a cancelled order",
        assignee: "Mira Tan",
        priority: "high",
        age: "2d",
      },
    ],
  },
];

/** New and finished tasks, every two days. */
export const EXAMPLE_ACTIVITY = [
  [2, 1],
  [1, 0],
  [3, 2],
  [0, 2],
  [2, 1],
  [1, 1],
  [2, 3],
  [1, 2],
  [0, 1],
  [3, 1],
  [2, 2],
  [1, 3],
  [3, 2],
  [2, 1],
  [3, 2],
];

type Test = {
  title: string;
  status: SiteStatus;
  /** One entry per step; empty means it has not run. */
  steps: ("ok" | "bad" | "now" | "")[];
  result: string;
  age: string;
};
export const EXAMPLE_TESTS: { title: string; site: string; tests: Test[] }[] = [
  {
    title: "Storefront",
    site: "staging.atlas.studio",
    tests: [
      {
        title: "Check out with a discount code",
        status: "failed",
        steps: ["ok", "ok", "ok", "bad", "", ""],
        result: "Failed at step 4",
        age: "2h ago",
      },
      {
        title: "Find a product with search",
        status: "done",
        steps: ["ok", "ok", "ok"],
        result: "Passed",
        age: "2h ago",
      },
      {
        title: "Create an account",
        status: "going",
        steps: ["ok", "ok", "now", ""],
        result: "On step 3",
        age: "Just now",
      },
    ],
  },
  {
    title: "Help site",
    site: "help.atlas.studio",
    tests: [
      {
        title: "Send a support request",
        status: "done",
        steps: ["ok", "ok", "ok"],
        result: "Passed",
        age: "Yesterday",
      },
      {
        title: "Download an invoice",
        status: "todo",
        steps: ["", "", ""],
        result: "Not run yet",
        age: "",
      },
    ],
  },
];

export const EXAMPLE_PEOPLE = [
  { name: "Mira Tan", you: true, handle: "@miratan", open: "2 open tasks", role: "Owner" },
  { name: "Jonas Weber", handle: "@jonasw", open: "3 open tasks", late: "1 late", role: "Member" },
  { name: "Siti Rahman", handle: "@sitirahman", open: "1 open task", role: "Member" },
  { name: "Daniel Ong", handle: "@danielong", open: "Nothing open", role: "Member" },
  { name: "Alex Lim", handle: "@alexlim", open: "4 open tasks", role: "Member" },
];
