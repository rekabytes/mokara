import type { CSSProperties } from "react";
function colorChannels(hex: string) {
  return [1, 3, 5].map((index) => Number.parseInt(hex.slice(index, index + 2), 16));
}
function luminance(channels: number[]) {
  const linear = channels.map((channel) => {
    const value = channel / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return (linear[0] ?? 0) * 0.2126 + (linear[1] ?? 0) * 0.7152 + (linear[2] ?? 0) * 0.0722;
}
export function supportContrastRatio(background: string, text: string) {
  const values = [luminance(colorChannels(background)), luminance(colorChannels(text))];
  return (Math.max(...values) + 0.05) / (Math.min(...values) + 0.05);
}
/** Preserve the selected hue while keeping white text at WCAG AA contrast. */
export function supportButtonStyle(hex: string, textColor?: string | null) {
  if (textColor) return { backgroundColor: hex, color: textColor };
  let channels = colorChannels(hex);
  while (luminance(channels) > 1.05 / 4.5 - 0.05) {
    channels = channels.map((channel) => Math.floor(channel * 0.97));
  }
  return {
    backgroundColor:
      "#" + channels.map((channel) => channel.toString(16).padStart(2, "0")).join(""),
    color: "#ffffff",
  };
}
/** The brand colors of a customer page: the color, the text on it, and a shade
 * of it that stays readable as an icon or a link on white. */
export function supportTheme(
  accent: string,
  textColor?: string | null
): CSSProperties & Record<`--ct-${string}`, string> {
  const { backgroundColor, color } = supportButtonStyle(accent, textColor);
  return {
    "--ct-brand": backgroundColor,
    "--ct-on-brand": color,
    "--ct-link": supportButtonStyle(accent).backgroundColor,
  };
}
export function supportInitial(name: string) {
  return name.trim().slice(0, 1).toUpperCase() || "?";
}
export function supportDay(iso: string, now = new Date()) {
  const date = new Date(iso);
  const days = Math.round(
    (new Date(now).setHours(0, 0, 0, 0) - new Date(iso).setHours(0, 0, 0, 0)) / 86_400_000
  );
  if (days === 0) return "Today";
  if (days === 1) return "Yesterday";
  return date.toLocaleDateString("en", {
    month: "short",
    day: "numeric",
    ...(date.getFullYear() === now.getFullYear() ? {} : { year: "numeric" }),
  });
}
export function supportClock(iso: string) {
  return new Date(iso).toLocaleTimeString("en", { hour: "numeric", minute: "2-digit" });
}
/** Reads a conversation to its end, so the newest message is never behind a
 * button. Very long ones stop after `pages` and hand back the cursor. */
export async function supportConversation<
  T extends { messages: { id: string }[]; next_cursor: string | null },
>(load: (cursor?: string) => Promise<T>, from?: string, pages = 5): Promise<T> {
  const first = await load(from);
  const messages = [...first.messages];
  let cursor = first.next_cursor;
  for (let page = 1; cursor && page < pages; page += 1) {
    const next = await load(cursor);
    messages.push(...next.messages);
    cursor = next.next_cursor;
  }
  return { ...first, messages, next_cursor: cursor };
}
export function supportEmbed(url: string) {
  // URL is supplied by backend discovery from AUTH_PUBLIC_URL. Escape markup
  // attributes rather than treating an operator-configured URL as raw HTML.
  const escaped = url
    .replaceAll("&", "&amp;")
    .replaceAll('"', "&quot;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
  return `<iframe src="${escaped}" title="Submit a support ticket" loading="lazy" referrerpolicy="no-referrer" style="width:100%;max-width:800px;height:880px;border:0;border-radius:18px"></iframe>`;
}
