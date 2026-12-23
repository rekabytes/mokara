"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import Image from "next/image";
import { LineIcon } from "@/components/LineIcon";
import { MenuAction, PropertyMenu } from "@/components/PropertyMenu";
import { api, type GitHubRepository } from "@/lib/api";

type Run = <T>(work: () => Promise<T>) => Promise<T | null>;
const GitHub = () => <Image src="/auth/github.svg" width={16} height={16} alt="" />;

/** The task made from a ticket, and the GitHub issue made from that task. */
export function TicketTask({
  taskId,
  busy,
  run,
  act,
  onCreate,
}: {
  taskId: string | null;
  busy: boolean;
  run: Run;
  act: Run;
  onCreate: () => Promise<void>;
}) {
  const router = useRouter();
  const [issueUrl, setIssueUrl] = useState<string | null>(null);
  const [repositories, setRepositories] = useState<GitHubRepository[] | null>(null);
  if (!taskId)
    return (
      <button
        type="button"
        className="prop-row"
        data-empty
        disabled={busy}
        onClick={() => void onCreate()}
      >
        <LineIcon name="plus" weight={2} />
        <span>Create a task</span>
      </button>
    );
  const look = async () => {
    const found = await run(() => Promise.all([api.getTask(taskId), api.getGitHubIntegration()]));
    if (!found) return;
    const [task, integration] = found;
    setIssueUrl(task.github_issue?.issue_url ?? null);
    setRepositories(
      integration.connection?.repositories.filter((row) => row.enabled && row.available) ?? []
    );
  };
  return (
    <PropertyMenu
      look="row"
      label="Task"
      kind="form"
      size="wide"
      onOpen={() => void look()}
      value={
        <>
          <LineIcon name="task" />
          <span>Open task</span>
        </>
      }
    >
      <MenuAction onClick={() => router.push("/tasks")}>
        <LineIcon name="task" />
        See it in Tasks
      </MenuAction>
      <hr />
      {issueUrl ? (
        <MenuAction onClick={() => window.open(issueUrl, "_blank", "noopener")}>
          <GitHub />
          Open the GitHub issue
        </MenuAction>
      ) : (
        <>
          <p className="support-menu-note">
            {repositories === null
              ? "Looking for your GitHub repositories…"
              : repositories.length
                ? "Create a GitHub issue from the task. It includes what the customer wrote, but not their name, email or your notes."
                : "Connect a GitHub repository in Settings to turn the task into an issue."}
          </p>
          {repositories?.map((repository) => (
            <MenuAction
              key={repository.id}
              onClick={() =>
                void act(() => api.publishGitHubIssue(taskId, repository.id)).then((result) => {
                  if (result?.github_issue.issue_url) setIssueUrl(result.github_issue.issue_url);
                })
              }
            >
              <GitHub />
              <span className="prop-name">{repository.full_name}</span>
              <small>{repository.private ? "Private" : "Public"}</small>
            </MenuAction>
          ))}
        </>
      )}
    </PropertyMenu>
  );
}
