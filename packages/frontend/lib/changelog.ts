import { z } from "zod";

export const changelogSchema = z.object({
  releases: z.array(
    z.object({
      version: z.string().regex(/^\d+\.\d+\.\d+$/),
      date: z.iso.date(),
      title: z.string().min(1),
      summary: z.string().min(1),
      changes: z.array(z.object({ title: z.string().min(1), body: z.string().min(1) })).min(1),
    })
  ),
});
export type Release = z.infer<typeof changelogSchema>["releases"][number];
export const dismissedReleasesSchema = z.record(z.string(), z.string());
export function isDismissedReleases(value: unknown): value is Record<string, string> {
  return dismissedReleasesSchema.safeParse(value).success;
}
export function hasNewRelease(dismissed: Record<string, string>, userId: string, version: string) {
  return !Object.hasOwn(dismissed, userId) || dismissed[userId] !== version;
}
/** A release someone joined on or after is not news to them. */
export function releasedAfterJoining(release: Pick<Release, "date">, joinedAt: string) {
  return release.date > joinedAt.slice(0, 10);
}

/** What someone has read: everything up to `since`, and these later versions.
 * Kept apart from the closed notice, which also closes by itself. */
const readReleasesSchema = z.object({ since: z.string(), read: z.array(z.string()) });
export type ReadReleases = z.infer<typeof readReleasesSchema>;
export function isReadReleases(value: unknown): value is Record<string, ReadReleases> {
  return z.record(z.string(), readReleasesSchema).safeParse(value).success;
}

/** Where reading starts for someone with nothing saved: after the last notice
 * they closed, or with only the newest release unread. */
export function firstRead(releases: Release[], dismissed: string | undefined): ReadReleases {
  return { since: dismissed ?? releases[1]?.version ?? "0.0.0", read: [] };
}

function isNewer(version: string, than: string) {
  const a = version.split(".").map(Number);
  const b = than.split(".").map(Number);
  const at = a.findIndex((part, index) => part !== b[index]);
  return at >= 0 && a[at] > (b[at] ?? 0);
}

export function unreadReleases(
  releases: Release[],
  { since, read }: ReadReleases,
  joinedAt: string
) {
  return releases
    .filter(
      (release) =>
        releasedAfterJoining(release, joinedAt) &&
        isNewer(release.version, since) &&
        !read.includes(release.version)
    )
    .map((release) => release.version);
}

/** Newest first, as the feed sends them, under the month they came out. */
export function releasesByMonth(releases: Release[]) {
  const months: { month: string; releases: Release[] }[] = [];
  for (const release of releases) {
    const month = releaseDate(release, { month: "long", year: "numeric" });
    const last = months.at(-1);
    if (last?.month === month) last.releases.push(release);
    else months.push({ month, releases: [release] });
  }
  return months;
}

export function releaseDate(
  { date }: Pick<Release, "date">,
  options: Intl.DateTimeFormatOptions = { dateStyle: "long" }
) {
  return new Intl.DateTimeFormat("en", { ...options, timeZone: "UTC" }).format(
    new Date(`${date}T00:00:00Z`)
  );
}
