import type { SitePriority, SiteStatus } from "@/components/site/SiteBoard";

export type ExampleTask = {
  id: string;
  title: string;
  priority: SitePriority;
  status: SiteStatus;
  project: string;
  color: string;
  due: string;
  owner: string;
  description: string;
  steps: [title: string, done: boolean][];
  comment: [author: string, text: string];
};

/** Invented work for a made-up studio; nothing here comes from a real workspace. */
export const EXAMPLE_TASKS: ExampleTask[] = [
  {
    id: "6A4973",
    title: "Fix flaky E2E suite on CI",
    priority: "high",
    status: "todo",
    project: "Mobile App",
    color: "#0ea5e9",
    due: "Today",
    owner: "Jonas Weber",
    description: "Three tests fail about once in ten runs. Find out why before we add more.",
    steps: [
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
    project: "Brand Refresh",
    color: "#f59e0b",
    due: "Fri",
    owner: "Mira Tan",
    description: "Three short emails for the first week. One idea in each.",
    steps: [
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
    project: "Mobile App",
    color: "#0ea5e9",
    due: "Next week",
    owner: "Jonas Weber",
    description: "Two days to learn whether this is worth building.",
    steps: [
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
    project: "Website Redesign",
    color: "#6366f1",
    due: "Thu",
    owner: "Mira Tan",
    description: "Walk every screen and list the colors that don’t match the design.",
    steps: [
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
    project: "Onboarding",
    color: "#db2777",
    due: "Today",
    owner: "Jonas Weber",
    description: "Read it as someone who has never seen Mokara.",
    steps: [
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
    project: "Website Redesign",
    color: "#6366f1",
    due: "Mon",
    owner: "Mira Tan",
    description: "Replace the old palette everywhere.",
    steps: [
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
    project: "Brand Refresh",
    color: "#f59e0b",
    due: "Tue",
    owner: "Jonas Weber",
    description: "Say what each plan costs in one line.",
    steps: [
      ["Draft", true],
      ["Review with Mira", true],
    ],
    comment: ["Mira Tan", "Much clearer."],
  },
];
