import type { McpConnection, SessionUser } from "@/lib/api";
import { ERROR_RULES } from "@mokara/shared/errors";
import { startChoice } from "@/lib/plan-choice";
import type { PlanChoice } from "@mokara/shared/plans";

export const TABS = [
  { id: "profile", label: "Profile" },
  { id: "sign-in", label: "Sign-in" },
  { id: "plan", label: "Plan" },
  { id: "github", label: "GitHub" },
  { id: "agents", label: "Agents" },
] as const;
export type Tab = (typeof TABS)[number]["id"];

export type Notice = { text: string; bad?: boolean };

const GITHUB: Record<string, Notice> = {
  connected: { text: "GitHub is connected. Switch on the repositories you want to use." },
  denied: { text: "GitHub access was denied.", bad: true },
  state_expired: { text: "That GitHub connection attempt expired. Start again.", bad: true },
  installation_unverified: {
    text: "Mokara couldn’t verify that GitHub installation. Try again.",
    bad: true,
  },
  failed: { text: "GitHub couldn’t be connected. Try again.", bad: true },
};

/** Google, GitHub and the payment page send people back here with the result in
 * the address, and the pricing page sends the plan someone picked. It picks the tab and says how it went. */
export function landing(
  search: string
): { tab: Tab; notice: Notice | null; start?: PlanChoice } | null {
  const query = new URLSearchParams(search);
  const github = query.get("github");
  if (github)
    return { tab: "github", notice: GITHUB[github] ?? { text: "GitHub sent you back here." } };
  const failed = query.get("auth_error");
  if (failed) {
    const known = failed.startsWith("social_") ? ERROR_RULES[failed]?.message : undefined;
    return {
      tab: "sign-in",
      notice: { text: known ?? "That account couldn’t be connected. Try again.", bad: true },
    };
  }
  if (query.get("auth_connected") === "1")
    return { tab: "sign-in", notice: { text: "Connected. You can sign in with it from now on." } };
  if (query.get("checkout") === "success")
    return {
      tab: "plan",
      notice: { text: "Thank you. If your new plan isn’t here yet, reload in a minute." },
    };
  const start = startChoice(search);
  if (start) return { tab: "plan", notice: null, start };
  return null;
}

export function tabFromHash(hash: string): Tab | null {
  return TABS.find((tab) => tab.id === hash.replace(/^#/, ""))?.id ?? null;
}

export function shownName(user: Pick<SessionUser, "display_name" | "username"> | null) {
  return user?.display_name?.trim() || user?.username || "";
}

export function fullDay(iso: string) {
  return new Date(iso).toLocaleDateString("en", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

export function shortDay(iso: string) {
  return new Date(iso).toLocaleDateString("en", { month: "short", day: "numeric" });
}

export function monthOf(iso: string) {
  return new Date(iso).toLocaleDateString("en", { month: "long", year: "numeric" });
}

export function ago(iso: string, now = Date.now()) {
  const seconds = Math.max(0, (now - Date.parse(iso)) / 1000);
  const [size, unit] =
    seconds >= 86_400 ? [86_400, "day"] : seconds >= 3_600 ? [3_600, "hour"] : [60, "minute"];
  const value = Math.floor(seconds / (size as number));
  return value === 0 ? "just now" : `${value} ${unit}${value === 1 ? "" : "s"} ago`;
}

export function accessText(connection: Pick<McpConnection, "access">) {
  return connection.access === "write" ? "Can make changes" : "Read only";
}

const WORDS: Record<string, string> = { github: "GitHub", uat: "UAT", kpi: "KPI", kpis: "KPIs" };

/** "publish_task_to_github" as people read it. */
export function operationName(operation: string) {
  const text = operation
    .split("_")
    .map((word) => WORDS[word] ?? word)
    .join(" ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Pending means the agent never heard back, so it may or may not have worked. */
export const RESULTS = { succeeded: "Done", failed: "Failed", pending: "Not confirmed" } as const;
