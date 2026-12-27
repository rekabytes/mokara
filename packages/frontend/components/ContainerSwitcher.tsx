"use client";

import { count } from "@mokara/shared/format";
import type { WorkspaceKind } from "@mokara/shared/options";
import { TEXT } from "@mokara/shared/limits";
import { useDialogFocus } from "@/hooks/use-dialog-focus";
import { useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { useContainers } from "@/lib/containers";
import { DUR, popoverVariants, backdropVariants, sheetVariants, snap } from "@/lib/motion";
import { ErrorBanner } from "@/components/ErrorBanner";
import { TeamTile } from "@/components/TeamTile";
import { cn } from "@/lib/cn";

// PRD-06: Linear-style container switcher. Lists every container the user
// belongs to (workspaces = private, teams = shared), selects the active one,
// and creates new ones via a modal that asks "individual or team".
// Selection lives in the Jotai container atoms, so every page follows along.

export function ContainerSwitcher() {
  const { containers, selected, setSelectedId, error, create, load } = useContainers();
  const router = useRouter();
  const path = usePathname();
  const [retrying, setRetrying] = useState(false);
  const [open, setOpen] = useState(false);
  const modalFocus = useDialogFocus();
  const [modalOpen, setModalOpen] = useState(false);
  const [name, setName] = useState("");
  const [kind, setKind] = useState<WorkspaceKind>("workspace");
  const trigger = useRef<HTMLButtonElement>(null);
  const pending = useRef(false);
  const [busy, setBusy] = useState(false);

  /** The Team page is the one page that names its workspace in the address. */
  function follow(id: string) {
    if (path.startsWith("/teams/")) router.push(`/teams/${id}`);
  }

  async function submit() {
    const trimmed = name.trim();
    if (!trimmed || pending.current) return;
    pending.current = true;
    setBusy(true);
    try {
      const created = await create(trimmed, kind);
      if (!created) return;
      follow(created.id);
      setName("");
      setKind("workspace");
      setModalOpen(false);
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  return (
    <div
      className="rail-switch"
      onKeyDown={(event) => {
        if (event.key !== "Escape" || !open) return;
        event.preventDefault();
        event.stopPropagation();
        setOpen(false);
        trigger.current?.focus();
      }}
    >
      <button
        ref={trigger}
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label={`Switch workspace or team${selected ? `, now ${selected.name}` : ""}`}
        data-tour="container-switcher"
        className="rail-button"
      >
        <TeamTile team={selected} className="rail-tile" />
        <span>
          <b>{selected?.name ?? (error ? "Workspaces" : "Loading…")}</b>
          {selected && <small>{audience(selected)}</small>}
        </span>
        <ChevronIcon open={open} />
      </button>

      {/* The create modal owns failures while it is open (PRD-11: a plan cap
          answers with workspace_limit / team_full, and the person hitting it is
          inside the modal). This line is for list-load errors only. */}
      {error && !modalOpen && (
        <div className="mt-1.5 rounded-xl bg-white p-2 text-[var(--color-ink)]">
          <ErrorBanner message={error.message} />
          <button
            type="button"
            className="btn-base btn-ghost mt-2 w-full"
            disabled={retrying}
            onClick={async () => {
              if (retrying) return;
              setRetrying(true);
              await load();
              setRetrying(false);
            }}
          >
            {retrying ? "Loading…" : "Retry workspaces"}
          </button>
        </div>
      )}

      {/* Backdrop closes the menu, so no outside-click listener is needed. */}
      {open && (
        <button
          type="button"
          tabIndex={-1}
          aria-label="Close workspace menu"
          onClick={() => setOpen(false)}
          className="rail-shield"
        />
      )}

      <AnimatePresence>
        {open && (
          <motion.div
            key="container-menu"
            variants={popoverVariants}
            initial="hidden"
            animate="visible"
            exit="hidden"
            className="rail-menu"
          >
            <div className="rail-menu-scroll">
              {containers.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  aria-current={selected?.id === c.id || undefined}
                  onClick={() => {
                    setSelectedId(c.id);
                    follow(c.id);
                    setOpen(false);
                    trigger.current?.focus();
                  }}
                >
                  <TeamTile team={c} className="rail-tile" />
                  <span className="rail-menu-name">{c.name}</span>
                  <small>{c.kind === "team" ? audience(c) : "Private"}</small>
                </button>
              ))}
              {containers.length === 0 && !error && (
                <p className="px-2.5 py-2 text-[0.9rem] text-[var(--color-ink-faint)]">
                  No workspaces yet.
                </p>
              )}
            </div>
            <hr />
            <button
              type="button"
              className="is-new"
              onClick={() => {
                setModalOpen(true);
                setOpen(false);
              }}
            >
              <PlusIcon />
              New workspace or team
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Portalled: inside the phone sidebar a fixed overlay would be sized by
          the sidebar's transform instead of the screen. */}
      {typeof document !== "undefined" &&
        createPortal(
          <AnimatePresence>
            {modalOpen && (
              <motion.div
                key="container-modal"
                ref={modalFocus}
                data-focus-scope
                tabIndex={-1}
                role="dialog"
                aria-modal="true"
                aria-label="Create a workspace or team"
                variants={backdropVariants}
                initial="hidden"
                animate="visible"
                exit="exit"
                onKeyDown={(e) => {
                  if (e.key === "Escape" && !pending.current) setModalOpen(false);
                }}
                className="fixed inset-0 z-50 grid place-items-center px-4"
              >
                <button
                  type="button"
                  aria-label="Close"
                  onClick={() => {
                    if (!pending.current) setModalOpen(false);
                  }}
                  className="absolute inset-0 cursor-default border-0 bg-[var(--color-scrim)]"
                />
                <motion.form
                  // No initial/animate: it inherits the parent's variant labels, so
                  // the card lifts in while the scrim fades and both reverse on
                  // close from one presence check.
                  variants={sheetVariants}
                  onSubmit={(e) => {
                    e.preventDefault();
                    void submit();
                  }}
                  className="relative z-10 max-h-[calc(100dvh-2rem)] overflow-y-auto overscroll-contain w-full max-w-[420px] rounded-[22px] bg-[var(--color-surface-solid)] p-6 shadow-[var(--shadow-dialog)]"
                >
                  <h2 className="m-0 mb-1 text-[1.3rem] font-semibold tracking-[-0.035em]">
                    New workspace or team
                  </h2>
                  <p className="m-0 mb-4 text-[0.92rem] text-[var(--color-ink-muted)]">
                    A workspace is private to you. A team is shared: you lead it and can add team
                    projects and KPIs right away.
                  </p>
                  <input
                    data-autofocus
                    type="text"
                    required
                    maxLength={TEXT.teamName}
                    disabled={busy}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Name"
                    className="field mb-3 w-full"
                  />
                  <div className="mb-4 grid grid-cols-2 gap-2">
                    <KindChoice
                      active={kind === "workspace"}
                      icon={<KindIcon kind="workspace" />}
                      title="Individual"
                      subtitle="Private to me"
                      onClick={() => setKind("workspace")}
                    />
                    <KindChoice
                      active={kind === "team"}
                      icon={<KindIcon kind="team" />}
                      title="Team"
                      subtitle="Shared with others"
                      onClick={() => setKind("team")}
                    />
                  </div>
                  {/* One block-error surface, inside the sheet that caused the
                  failure — previously a create error only appeared as a small
                  line under a closed menu. */}
                  <ErrorBanner message={error?.message} className="mb-3" />
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        if (!pending.current) setModalOpen(false);
                      }}
                      className="app-button is-quiet"
                    >
                      Cancel
                    </button>
                    <button type="submit" disabled={!name.trim() || busy} className="app-button">
                      {busy ? "Creating…" : "Create"}
                    </button>
                  </div>
                </motion.form>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}
    </div>
  );
}

function audience(container: { kind: WorkspaceKind; member_count: number }) {
  if (container.kind === "workspace") return "Private workspace";
  return count(container.member_count, "person", "people");
}

function KindChoice({
  active,
  icon,
  title,
  subtitle,
  onClick,
}: {
  active: boolean;
  icon: React.ReactNode;
  title: string;
  subtitle: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "flex cursor-pointer flex-col items-start gap-0.5 rounded-[10px] border px-3 py-2.5 text-left transition-colors duration-[120ms]",
        active
          ? "border-[var(--color-accent)] bg-[var(--color-mist)]"
          : "border-[var(--color-border-soft)] hover:bg-[var(--color-surface-2)]"
      )}
    >
      <span className="flex items-center gap-1.5 text-[0.84rem] font-semibold text-[var(--color-ink)]">
        {icon}
        {title}
      </span>
      <span className="text-[0.72rem] text-[var(--color-ink-faint)]">{subtitle}</span>
    </button>
  );
}

function KindIcon({ kind }: { kind: WorkspaceKind }) {
  if (kind === "team") {
    return (
      <svg
        width="15"
        height="15"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        className="shrink-0 text-[var(--color-accent)]"
      >
        <circle cx="9" cy="8" r="3.2" />
        <path d="M3.5 19c.6-3 2.8-4.6 5.5-4.6s4.9 1.6 5.5 4.6" />
        <circle cx="16.5" cy="9" r="2.5" />
        <path d="M15.5 14.6c2.4.2 4.1 1.7 4.6 4" />
      </svg>
    );
  }
  return (
    <svg
      width="15"
      height="15"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="shrink-0 text-[var(--color-ink-faint)]"
    >
      <rect x="5" y="10.5" width="14" height="9" rx="2" />
      <path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5" />
    </svg>
  );
}

function ChevronIcon({ open }: { open: boolean }) {
  return (
    <motion.svg
      // Rotation is derived from `open` in render — no effect, no class toggle.
      animate={{ rotate: open ? 180 : 0 }}
      transition={snap(DUR.fast)}
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="shrink-0"
    >
      <path d="M6 9l6 6 6-6" />
    </motion.svg>
  );
}

function PlusIcon() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}
