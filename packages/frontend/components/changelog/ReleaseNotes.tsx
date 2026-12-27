"use client";

import { fullDay, shortDay } from "@mokara/shared/format";
import { useRef, useState, type KeyboardEvent } from "react";
import { flushSync } from "react-dom";
import { LineIcon } from "@/components/LineIcon";
import { releasesByMonth, type Release } from "@/lib/changelog";
import { cn } from "@/lib/cn";
import { RELEASE_PICTURES } from "./release-pictures";

/** Every release on the left, the picked one on the right. A phone shows one at
 * a time. */
export function ReleaseNotes({
  releases,
  unread,
  onRead,
}: {
  releases: Release[];
  unread: string[];
  onRead: (version: string) => void;
}) {
  const [version, setVersion] = useState(releases[0].version);
  const [listing, setListing] = useState(false);
  const list = useRef<HTMLElement>(null);
  const back = useRef<HTMLButtonElement>(null);
  const release = releases.find((entry) => entry.version === version) ?? releases[0];

  const pick = (next: string) => {
    onRead(next);
    // On a phone the list is hidden by this, and focus has to go somewhere.
    flushSync(() => {
      setVersion(next);
      setListing(false);
    });
    back.current?.focus({ preventScroll: true });
  };
  const showList = () => {
    flushSync(() => setListing(true));
    list.current?.querySelector<HTMLElement>("[aria-current]")?.focus();
  };
  const move = (event: KeyboardEvent<HTMLElement>) => {
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (!step || !(event.target instanceof HTMLButtonElement)) return;
    event.preventDefault();
    const buttons = [...event.currentTarget.querySelectorAll("button")];
    const next = buttons[buttons.indexOf(event.target) + step];
    next?.focus();
    if (!listing) next?.click();
  };

  return (
    <div className="release-window" data-listing={listing || undefined}>
      <div className="release-list">
        <h2>What&apos;s new</h2>
        <nav ref={list} aria-label="Updates" onKeyDown={move}>
          {releasesByMonth(releases).map((group) => (
            <section key={group.month} aria-label={group.month}>
              <h3>{group.month}</h3>
              {group.releases.map((entry) => (
                <button
                  key={entry.version}
                  type="button"
                  aria-current={entry.version === version || undefined}
                  onClick={() => pick(entry.version)}
                >
                  {entry.title}
                  <small>
                    <time dateTime={entry.date}>{shortDay(entry.date, undefined, "UTC")}</time>,
                    version {entry.version}
                  </small>
                  {unread.includes(entry.version) && (
                    <i>
                      <span className="sr-only">Not read yet</span>
                    </i>
                  )}
                </button>
              ))}
            </section>
          ))}
        </nav>
      </div>
      <div className="release-reader">
        <button ref={back} type="button" className="release-back" onClick={showList}>
          <LineIcon name="back" size={18} weight={2} />
          All updates
        </button>
        {/* Keyed, so each release opens at its top. */}
        <ReleaseNote key={version} release={release} />
      </div>
    </div>
  );
}

const COVERS = 3;

export function ReleaseNote({ release }: { release: Release }) {
  const picture = RELEASE_PICTURES[release.version];
  const heading = (
    <>
      <p className="release-date">
        <time dateTime={release.date}>{fullDay(release.date, "UTC")}</time>, version{" "}
        {release.version}
      </p>
      <h2>{release.title}</h2>
      <p className="release-summary">{release.summary}</p>
    </>
  );
  return (
    <article className="release-note" data-picture={picture ? "" : undefined}>
      {picture ? (
        <header>
          {heading}
          {picture.top}
        </header>
      ) : (
        <header
          className="release-cover"
          // Neighbors in the list get a different crop of the mark.
          data-crop={Number(release.version.split(".")[2]) % COVERS}
        >
          <span className="app-mark" aria-hidden="true" />
          {heading}
        </header>
      )}
      <div
        className={cn(
          "release-changes",
          release.changes.length % 2 === 1 && "is-odd",
          release.changes.length < 3 && "is-short"
        )}
      >
        {release.changes.map((change, index) => (
          <section key={change.title}>
            <h3>{change.title}</h3>
            <p>{change.body}</p>
            {picture?.under?.[index]}
          </section>
        ))}
      </div>
    </article>
  );
}
