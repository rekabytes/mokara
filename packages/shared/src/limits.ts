// Limits that are the same on every plan. The server enforces them, and forms,
// guides and policies show them. Limits that depend on the plan are in plans.ts.

const KiB = 1024;
export const MiB = 1024 * KiB;
export const GiB = 1024 * MiB;

/** Characters allowed in what people type. */
export const TEXT = {
  usernameMin: 3,
  username: 20,
  displayName: 50,
  teamName: 50,
  projectName: 50,
  taskTitle: 500,
  taskDescription: 20_000,
  sizeReason: 300,
  step: 200,
  comment: 2_000,
  /** The older KPIs that tasks count toward. */
  taskKpiName: 60,
  kpiName: 100,
  kpiUnit: 30,
  kpiNote: 2_000,
  fileName: 200,
  agentName: 80,
  siteName: 100,
  siteGreeting: 200,
  ticketSubject: 200,
  ticketDetails: 10_000,
  ticketArea: 100,
  customerName: 100,
  email: 254,
  testWebsiteName: 80,
  testName: 120,
  testStep: 500,
  testPath: 500,
  sitePassword: 200,
} as const;

/** How many of something. */
export const COUNTS = {
  testSteps: 50,
  ticketFiles: 3,
  siteOrigins: 10,
  taskKpis: 20,
  kpiContributors: 100,
  agentWorkspaces: 20,
  /** Pages one agent call can read from a PDF. */
  agentPdfPages: 5,
} as const;

/** Bytes. */
export const FILES = {
  /** An image on a task or comment. PDFs use the plan's limit. */
  taskImageBytes: 3 * MiB,
  ticketFileBytes: 3 * MiB,
  screenshotBytes: 3 * MiB,
  /** Uploads and pictures through an agent. Larger files use the web app. */
  agentFileBytes: 1 * MiB,
  agentPdfBytes: 10 * MiB,
  agentChunkBytes: 64 * KiB,
} as const;

/** Days. */
export const DAYS = {
  session: 7,
  trash: 30,
  ticketLink: 90,
  /** Agent connections made with the setup prompt, and the longest token. */
  agentConnection: 90,
  /** An agent that signed in through the browser. */
  agentSignIn: 30,
  /** The suggested life of a token made by hand. */
  agentToken: 30,
} as const;

/** How long a file of this size is as base64, 4 characters for every 3 bytes. */
export const base64Length = (bytes: number): number => Math.ceil(bytes / 3) * 4;

/** How long a token made by hand can last. */
export const TOKEN_DAYS: readonly number[] = [7, DAYS.agentToken, DAYS.agentConnection];
