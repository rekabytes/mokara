"use client";

// The board itself, split in two: `BoardToolbar` (the filter tabs and the sort
// menu) and `TaskBoard` (the scrolling list, its empty states and the
// collapsible status groups). Both are presentational.
//
// Contracts that live here and must not be broken:
//   - `data-tour="board-controls"` frames ONLY the four filter tabs.
//   - the tabs share ONE `layoutId`, so the underline travels between them.
//   - the scroller carries `layoutScroll`: rows and their highlight animate by
//     layout, and framer-motion has to know how far the list has scrolled.

import { MenuItem, PropertyMenu } from "@/components/PropertyMenu";
import { LineIcon } from "@/components/LineIcon";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { FILTERS, SORTS } from "./board-model";
import { TaskRow } from "./TaskRow";
import type { Project, Task } from "@/lib/api";
import type { GroupId, TaskFilter, TaskSort } from "./task-view";
import { DUR, snap, collapseVariants, reducedCollapseVariants } from "@/lib/motion";

export function BoardToolbar({
  filter,
  setFilter,
  sort,
  setSort,
}: {
  filter: TaskFilter;
  setFilter: (next: TaskFilter) => void;
  sort: TaskSort;
  setSort: (next: TaskSort) => void;
}) {
  return (
    <div className="work-tools">
      <div className="work-tabs" data-tour="board-controls" role="group" aria-label="Filter tasks">
        {FILTERS.map((f) => (
          <button
            key={f.id}
            type="button"
            aria-pressed={filter === f.id}
            onClick={() => setFilter(f.id)}
          >
            {f.label}
            {filter === f.id && (
              <motion.span
                layoutId="work-tab-line"
                className="work-tab-line"
                transition={snap(DUR.base)}
              />
            )}
          </button>
        ))}
      </div>
      <PropertyMenu
        look="sort"
        label="Sort by"
        size="narrow"
        value={
          <>
            <span className="task-sort-label" aria-hidden="true">
              Sort by
            </span>
            <b>{SORTS.find((s) => s.id === sort)?.label}</b>
            <LineIcon name="chevron" size={14} weight={2.2} />
          </>
        }
      >
        {SORTS.map((s) => (
          <MenuItem key={s.id} selected={s.id === sort} onClick={() => setSort(s.id)}>
            {s.label}
          </MenuItem>
        ))}
      </PropertyMenu>
    </div>
  );
}

const NOTHING: Record<TaskFilter, { title: string; body: string }> = {
  active: { title: "No open tasks", body: "Everything here is finished." },
  today: { title: "Nothing due today", body: "Try another filter." },
  week: { title: "Nothing due this week", body: "Try another filter." },
  done: { title: "Nothing finished yet", body: "Tasks you complete are kept here." },
};

const ALL_LIT = {
  title: "Every light is on",
  body: "Everything here is finished. Merry Christmas from Mokara.",
};

export function TaskBoard({
  ready,
  totalTasks,
  totalVisible,
  filter,
  allLit,
  visibleGroups,
  visibleByGroup,
  collapsed,
  toggleGroup,
  projects,
  selectedId,
  freshId,
  onFreshEnd,
  openModal,
  onTour,
  openTask,
  toggleTask,
}: {
  ready: boolean;
  totalTasks: number;
  totalVisible: number;
  filter: TaskFilter;
  /** Christmas, and nothing is left to do. */
  allLit: boolean;
  visibleGroups: { id: GroupId; name: string }[];
  visibleByGroup: Record<GroupId, Task[]>;
  collapsed: Set<GroupId>;
  toggleGroup: (g: GroupId) => void;
  projects: Project[];
  selectedId: string | null;
  freshId: string | null;
  onFreshEnd: () => void;
  openModal: () => void;
  onTour: () => void;
  openTask: (id: string) => void;
  toggleTask: (t: Task) => Promise<void>;
}) {
  const reduced = useReducedMotion();
  const nothing = allLit && filter === "active" ? ALL_LIT : NOTHING[filter];
  return (
    <motion.div layoutScroll className="work-scroll">
      {!ready ? (
        <p className="work-none" role="status">
          Loading tasks…
        </p>
      ) : totalTasks === 0 ? (
        <div className="work-none">
          <h2>Add your first task</h2>
          <p>
            Write down one thing you need to do. You can set a date, a project and a teammate on it
            later.
          </p>
          <button type="button" onClick={openModal} className="app-button">
            <LineIcon name="plus" weight={2.4} />
            New task
          </button>
          <button type="button" onClick={onTour} className="app-button is-quiet task-tour-button">
            Take the tour
          </button>
        </div>
      ) : totalVisible === 0 ? (
        <div className="work-none">
          <h2>{nothing.title}</h2>
          <p>{nothing.body}</p>
        </div>
      ) : (
        visibleGroups.map((g) => {
          const items = visibleByGroup[g.id];
          if (items.length === 0) return null;
          const isCollapsed = collapsed.has(g.id);
          return (
            <section key={g.id} aria-label={g.name}>
              <button
                type="button"
                aria-expanded={!isCollapsed}
                onClick={() => toggleGroup(g.id)}
                className="work-group"
              >
                <LineIcon name="chevron" size={14} weight={2.2} />
                {g.name}
                <span>{items.length}</span>
              </button>
              {/* Collapse is measured by framer-motion (`height: "auto"` in
                  lib/motion.ts), so no scrollHeight in an effect. */}
              <AnimatePresence initial={false}>
                {!isCollapsed && (
                  <motion.ul
                    key="rows"
                    variants={reduced ? reducedCollapseVariants : collapseVariants}
                    initial="hidden"
                    animate="visible"
                    exit="hidden"
                    className="task-rows"
                  >
                    {items.map((t) => (
                      <TaskRow
                        key={t.id}
                        task={t}
                        project={projects.find((p) => p.id === t.project_id) ?? null}
                        selected={t.id === selectedId}
                        fresh={t.id === freshId}
                        onFreshEnd={onFreshEnd}
                        onOpen={() => openTask(t.id)}
                        onToggle={() => toggleTask(t)}
                      />
                    ))}
                  </motion.ul>
                )}
              </AnimatePresence>
            </section>
          );
        })
      )}
    </motion.div>
  );
}
