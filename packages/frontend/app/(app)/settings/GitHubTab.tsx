"use client";
import { useState } from "react";
import { AnimatePresence } from "framer-motion";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { ErrorBanner } from "@/components/ErrorBanner";
import { LineIcon } from "@/components/LineIcon";
import { MenuAction, PropertyMenu } from "@/components/PropertyMenu";
import { ReadFailed } from "@/components/ReadFailed";
import { ProviderMark } from "@/components/SocialSignIn";
import { api } from "@/lib/api";
import { atLimit, isActive, limitNote, listRepositories, repositoryStatus } from "./repositories";
import { Attention, NoticeLine } from "./Section";
import type { useGitHub } from "./use-github";

export function GitHubTab({ github }: { github: ReturnType<typeof useGitHub> }) {
  const { data, busy, error } = github;
  const [search, setSearch] = useState("");
  const [leaving, setLeaving] = useState(false);
  if (!data)
    return github.failed ? (
      <ReadFailed message={github.failed.message} onRetry={github.retry} />
    ) : (
      <p className="work-none work-wait" role="status">
        Loading GitHub…
      </p>
    );
  if (!data.configured)
    return (
      <div className="work-none">
        <h2>GitHub isn’t set up here</h2>
        <p>The person who runs this server can turn it on.</p>
      </div>
    );
  if (!data.connection)
    return (
      <>
        <ErrorBanner className="mt-4" message={error?.message} />
        <div className="work-none">
          <h2>Link your tasks to GitHub</h2>
          <p>
            Turn a task into an issue, and see its status change when the pull request merges. You
            choose which repositories Mokara can see.
          </p>
          <button
            type="button"
            className="app-button"
            disabled={busy}
            onClick={() => void github.open("connect")}
          >
            {busy ? "Opening GitHub…" : "Connect GitHub"}
          </button>
        </div>
      </>
    );

  const { connection, repository_limit: limit } = data;
  const { repositories, reauthorization_required: lost, verification_error: unsure } = connection;
  const on = repositories.filter(isActive).length;
  const paused = repositories.filter((row) => row.paused_by_plan && row.available).length;
  const shown = listRepositories(repositories, github.first, search);
  return (
    <>
      <div className="github-who">
        <ProviderMark provider="github" />
        <span className="work-row-name">
          <b>@{connection.github_login}</b>
          <small>Your GitHub account</small>
        </span>
        {lost || unsure ? (
          <span className="settings-warn">{lost ? "Needs reconnecting" : "Can’t check it"}</span>
        ) : (
          <span className="settings-ok">
            <LineIcon name="tick" weight={2.4} />
            Connected
          </span>
        )}
        <PropertyMenu
          look="icon"
          kind="form"
          label="GitHub actions"
          value={<LineIcon name="dots" size={18} weight={2.6} />}
        >
          {!lost && (
            <MenuAction onClick={() => void github.check()}>
              <LineIcon name="refresh" />
              Check for changes
            </MenuAction>
          )}
          <MenuAction onClick={() => void github.open("install")}>
            <LineIcon name="external" />
            Choose access on GitHub
          </MenuAction>
          <hr />
          <MenuAction danger onClick={() => setLeaving(true)}>
            <LineIcon name="close" />
            Disconnect
          </MenuAction>
        </PropertyMenu>
      </div>
      {lost ? (
        <Attention
          action={
            <button
              type="button"
              className="app-button"
              disabled={busy}
              onClick={() => void github.open("connect")}
            >
              Reconnect
            </button>
          }
        >
          GitHub stopped accepting our access. Your repositories are saved and come back when you
          reconnect.
        </Attention>
      ) : (
        unsure && (
          <Attention
            action={
              <button
                type="button"
                className="app-button"
                disabled={busy}
                onClick={() => void github.check()}
              >
                Try again
              </button>
            }
          >
            GitHub isn’t answering right now. Your repositories are saved.
          </Attention>
        )
      )}
      {!data.sync_configured && (
        <p className="work-tip">
          Task statuses don’t follow GitHub yet. The person who runs this server needs to set up its
          webhook.
        </p>
      )}
      <NoticeLine notice={github.message ? { text: github.message } : null} />
      <ErrorBanner className="mt-4" message={error?.message} />
      <div className="github-title">
        <h2>
          Repositories{" "}
          <span role="status">{limit === null ? `${on} on` : `${on} of ${limit} on`}</span>
        </h2>
        {repositories.length > 8 && (
          <label className="work-find">
            <LineIcon name="search" />
            <input
              type="search"
              aria-label="Find a repository"
              placeholder="Find a repository"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </label>
        )}
      </div>
      <p className="settings-note">
        {repositories.length === 0
          ? "None yet. Choose which ones Mokara can see on GitHub."
          : limitNote(on, limit, paused)}
      </p>
      <ul className="work-rows">
        {shown.map((repository) => {
          const status = repositoryStatus(repository);
          const active = status === "active";
          return (
            <li key={repository.id}>
              <div className="work-row" data-quiet={status === "unavailable" || undefined}>
                <span className="work-row-name">
                  <b>{repository.full_name}</b>
                  <small>
                    {status === "unavailable"
                      ? "Mokara can’t reach it any more"
                      : repository.paused_by_plan
                        ? "Paused by your plan"
                        : repository.private
                          ? "Private"
                          : "Public"}
                  </small>
                </span>
                <button
                  type="button"
                  role="switch"
                  className="app-switch"
                  aria-checked={active}
                  aria-label={repository.full_name}
                  aria-disabled={busy || undefined}
                  disabled={lost || status === "unavailable" || (!active && atLimit(on, limit))}
                  onClick={() => void github.toggle(repository.id)}
                >
                  <i />
                </button>
              </div>
            </li>
          );
        })}
      </ul>
      {repositories.length > 0 && shown.length === 0 && (
        <p className="settings-note">No repository has “{search.trim()}” in its name.</p>
      )}
      <button
        type="button"
        className="settings-link"
        disabled={busy}
        onClick={() => void github.open("install")}
      >
        Add repositories on GitHub
      </button>
      <AnimatePresence>
        {leaving && (
          <ConfirmDialog
            title="Disconnect GitHub?"
            help="You can’t create issues from tasks until you connect again. Links to existing issues stay."
            action="Disconnect"
            danger
            failed="Couldn’t disconnect GitHub. Try again."
            onConfirm={() => api.disconnectGitHub()}
            onDone={() => {
              setLeaving(false);
              github.disconnected();
            }}
            onClose={() => setLeaving(false)}
          />
        )}
      </AnimatePresence>
    </>
  );
}
