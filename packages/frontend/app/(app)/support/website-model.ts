import { COUNTS } from "@mokara/shared/limits";
import type { SupportSite, SupportSiteDraft } from "@/lib/support-types";

export const DEFAULT_ACCENT = "#6366f1";
export const DEFAULT_GREETING = "Report an issue or send a request.";
export const ACCENTS = [
  { name: "Mokara indigo", value: DEFAULT_ACCENT },
  { name: "Blue", value: "#2563eb" },
  { name: "Teal", value: "#0f766e" },
  { name: "Green", value: "#15803d" },
  { name: "Amber", value: "#b45309" },
  { name: "Red", value: "#be123c" },
  { name: "Slate", value: "#475569" },
] as const;
/** `null` lets Mokara keep white text and darken the color until it reads. */
export const TEXT_COLORS = [
  { name: "Automatic", value: null },
  { name: "White", value: "#ffffff" },
  { name: "Dark", value: "#0f172a" },
] as const;

export type WebsiteDraft = {
  name: string;
  addresses: string;
  accent: string;
  textColor: string | null;
  greeting: string;
  enabled: boolean;
};
export function websiteDraft(site: SupportSite | null): WebsiteDraft {
  return {
    name: site?.name ?? "",
    addresses: site?.origins.join("\n") ?? "",
    accent: (site?.accent ?? DEFAULT_ACCENT).toUpperCase(),
    textColor: site?.button_text_color?.toLowerCase() ?? null,
    greeting: site?.greeting ?? DEFAULT_GREETING,
    enabled: site?.enabled ?? true,
  };
}
export function hexColor(value: string) {
  return /^#[\da-f]{6}$/i.test(value) ? value.toLowerCase() : null;
}
const LOCAL = ["localhost", "127.0.0.1"];
/** "shop.example.com/help" becomes "https://shop.example.com"; `null` when the
 * form could never open there. */
export function websiteAddress(line: string) {
  const text = line.trim();
  try {
    const url = new URL(
      /^[a-z][a-z\d+.-]*:/i.test(text) && !/^[^:/]+:\d/.test(text) ? text : `https://${text}`
    );
    const allowed =
      (url.protocol === "https:" && (url.hostname.includes(".") || LOCAL.includes(url.hostname))) ||
      (url.protocol === "http:" && LOCAL.includes(url.hostname));
    return allowed && !url.username && !url.password && !url.hostname.includes("*")
      ? url.origin
      : null;
  } catch {
    return null;
  }
}
export function websiteAddresses(text: string) {
  const lines = text
    .split(/\s+/)
    .map((line) => line.trim())
    .filter(Boolean);
  const origins = [...new Set(lines.map(websiteAddress).filter((origin) => origin !== null))];
  return { origins, wrong: lines.find((line) => websiteAddress(line) === null) ?? null };
}
/** What gets saved, or `null` while something is missing. */
export function websitePayload(draft: WebsiteDraft): SupportSiteDraft | null {
  const { origins, wrong } = websiteAddresses(draft.addresses);
  const accent = hexColor(draft.accent);
  if (!draft.name.trim() || !draft.greeting.trim() || !accent) return null;
  if (wrong !== null || !origins.length || origins.length > COUNTS.siteOrigins) return null;
  return {
    name: draft.name.trim(),
    origins,
    accent,
    button_text_color: draft.textColor,
    greeting: draft.greeting.trim(),
    enabled: draft.enabled,
  };
}
export function siteDraft(site: SupportSite, change: Partial<SupportSiteDraft>): SupportSiteDraft {
  return {
    name: site.name,
    origins: site.origins,
    accent: site.accent,
    button_text_color: site.button_text_color ?? null,
    greeting: site.greeting,
    enabled: site.enabled,
    ...change,
  };
}
export const bareAddress = (origin: string) => origin.replace(/^https?:\/\//, "");
