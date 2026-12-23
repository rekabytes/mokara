"use client";
import Link from "next/link";
import { useSetAtom } from "jotai";
import { StatusMark } from "@/components/StatusMark";
import type { Task } from "@/lib/api";
import { useContainers } from "@/lib/containers";
import { dueText } from "@/lib/due-date";
import { openTaskAtom } from "@/lib/open-task";

/** Open tasks in a side panel. Each one opens in Tasks. */
export function TaskLines({ teamId, tasks }: { teamId: string; tasks: Task[] }) {
  const openTask = useSetAtom(openTaskAtom);
  const { selected, setSelectedId } = useContainers();
  return (
    <ul className="team-lines">
      {tasks.map((task) => {
        const due = task.due_date && dueText(task.due_date, false);
        return (
          <li key={task.id}>
            <Link
              href="/tasks"
              onClick={() => {
                if (selected?.id !== teamId) setSelectedId(teamId);
                openTask(task.id);
              }}
            >
              <StatusMark status={task.status} />
              <b>{task.title}</b>
              {due && <em className={due.late ? "is-late" : undefined}>{due.text}</em>}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
