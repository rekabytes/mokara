"use client";

import { PRIORITY_LABELS } from "@mokara/shared/options";
import { Avatar } from "@/components/Avatar";
import { LineIcon } from "@/components/LineIcon";
import { PriorityBars } from "@/components/PriorityBars";
import { SizeBadge } from "@/components/SizeBadge";
import { StatusMark } from "@/components/StatusMark";
import { useRef, useState } from "react";
import { ProjectDot } from "./chrome";
import { dueText, isClosed } from "./task-format";
import type { Project, Task } from "@/lib/api";
import { DUR, listItemVariants, snap } from "@/lib/motion";
import { motion, useReducedMotion } from "framer-motion";
// One row of the board: status circle, title, project, assignee, priority, size
// and due date. Everything else about a task is in its panel.
//
// Motion rules that live here: the row animates `layout="position"` ONLY (the
// house rule for lists: no size projection inside the clipped scroller).

/** Long enough to see the tick drawn before the row leaves its group. */
const FINISH_MS = 600;

export function TaskRow({
  task,
  project,
  selected,
  fresh,
  onOpen,
  onToggle,
  onFreshEnd,
}: {
  task: Task;
  project: Project | null;
  selected: boolean;
  /** Just created: the row flashes once. */
  fresh: boolean;
  onOpen: () => void;
  onToggle: () => Promise<void>;
  onFreshEnd: () => void;
}) {
  const reduced = useReducedMotion();
  const [finishing, setFinishing] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const done = task.status === "done";
  const closed = isClosed(task) || finishing;
  const due = task.due_date ? dueText(task.due_date, closed) : null;
  const person = task.assignee && (task.assignee.display_name || task.assignee.username);

  function toggle() {
    if (done) {
      void onToggle();
      return;
    }
    // A second click while the tick draws takes it back.
    if (timer.current) {
      clearTimeout(timer.current);
      timer.current = null;
      setFinishing(false);
      return;
    }
    setFinishing(true);
    // Not cleared on unmount: leaving the page must not lose the click.
    timer.current = setTimeout(
      () => {
        timer.current = null;
        // If the write failed, the row goes back to what the server says.
        void onToggle().finally(() => setFinishing(false));
      },
      reduced ? 0 : FINISH_MS
    );
  }

  return (
    <motion.li
      onClick={onOpen}
      onAnimationEnd={(event) => {
        if (event.animationName === "task-fresh") onFreshEnd();
      }}
      data-tour="task-row"
      data-selected={selected || undefined}
      data-closed={closed || undefined}
      data-fresh={fresh || undefined}
      layout="position"
      variants={listItemVariants}
      initial="hidden"
      animate="visible"
      exit="exit"
      className="task-row"
    >
      {/* One shared layoutId, so the highlight travels to the row you open. */}
      {selected && (
        <motion.span
          layoutId="task-row-plate"
          className="task-row-plate"
          transition={snap(DUR.panel)}
        />
      )}
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          toggle();
        }}
        aria-label={`${done ? "Mark as not done" : "Mark as done"}: ${task.title}`}
        aria-pressed={done}
        className="task-row-status"
      >
        <StatusMark status={finishing ? "done" : task.status} pop={finishing} />
      </button>
      <div className="task-row-title">
        <button
          type="button"
          aria-current={selected || undefined}
          onClick={(event) => {
            event.stopPropagation();
            onOpen();
          }}
        >
          {task.title}
        </button>
        {task.flagged && (
          <span className="task-row-flag" title="Flagged">
            <LineIcon name="flag" size={14} />
            <span className="sr-only">Flagged</span>
          </span>
        )}
        {task.agent_ready && (
          <span className="task-row-tag">
            {task.agent_sync_paused ? "Agent paused" : "Ready for agent"}
          </span>
        )}
      </div>
      <span className="task-row-project">
        {project && (
          <>
            <ProjectDot color={project.color} />
            <span>{project.name}</span>
          </>
        )}
      </span>
      <span className="task-row-person" title={person ? `Assigned to ${person}` : undefined}>
        {task.assignee && person && (
          <>
            <Avatar name={person} />
            <span className="sr-only">Assigned to {person}</span>
          </>
        )}
      </span>
      <span className="task-row-priority" title={`${PRIORITY_LABELS[task.priority]} priority`}>
        <PriorityBars priority={task.priority} />
        <span className="sr-only">{PRIORITY_LABELS[task.priority]} priority</span>
      </span>
      <span className="task-row-size">
        <SizeBadge size={task.size} />
      </span>
      <span className="task-row-due" data-late={due?.late || undefined}>
        {due?.text}
      </span>
    </motion.li>
  );
}
