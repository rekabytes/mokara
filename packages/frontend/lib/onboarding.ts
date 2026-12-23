export type CardSide = "right" | "left" | "bottom";

// PRD-13: the guided walkthrough — its content, its one visibility rule, and the
// little engine that walks it. Pure data and pure functions (no React, no DOM)
// so every decision it makes can be truth-tabled in a one-shot tsx script
// instead of only in a browser.
//
// Second pass (2026-09-09, owner ask): what began as five static coach marks is
// now a walkthrough with three kinds of step. A LOOK step frames a control and
// advances on Next. An ACT step leaves the highlighted control live — the user
// is meant to use it. A WAIT step holds until the app itself reports the action
// happened (the form opened, the task was created, a task was opened) and then
// advances by itself; its card offers "Skip step" instead of "Next", so no step
// can ever trap anyone. Only ever REQUIRED: opening the form, submitting it, and
// clicking a task. Never required, only shown: attaching files, writing a
// description, adding steps, posting a comment (the owner's explicit rule —
// "don't ask the user to add an image, just show that we can").

/** The tour only ever coaches the board. */
export const TOUR_PATHNAME = "/tasks";

/** Below this the sidebar is a slide-in drawer, so the sidebar targets do not
 * exist. The tour stays closed and the empty board hides its button.
 * Matches AppShell's `max-[800px]` breakpoint. */
export const TOUR_MIN_WIDTH = 800;

/** The `data-tour` contract. Every id here must exist somewhere in the source
 * (the verification harness greps for it), and the ones a component renders
 * conditionally are allowed to be absent at runtime — a missing target skips its
 * step rather than throwing. */
export type TourTargetId =
  | "container-switcher"
  | "create-task"
  | "task-row"
  | "board-controls"
  | "notifications-bell"
  | "nav-team"
  // the new-task form
  | "task-fields"
  | "task-chips"
  | "task-steps"
  | "task-attach"
  | "task-submit"
  // inside the task drawer
  | "drawer-title"
  | "drawer-description"
  | "drawer-checklist"
  | "drawer-files"
  | "drawer-chips"
  | "drawer-more"
  | "drawer-composer";

/** The slice of app state the walkthrough reasons about. Everything here is
 * state the tasks page already owns — no new fetch, no lifted comment state. */
export type TourProgress = {
  /** Tasks in the current container. */
  taskCount: number;
  /** The new-task form is open. */
  modalOpen: boolean;
  /** A task's drawer is open. */
  taskOpen: boolean;
};

/** The app events a WAIT step can gate on. */
export type TourWait = "modal-open" | "task-created" | "task-opened";

export type TourStep = {
  /** Stable id — the dots/counter key and the harness's per-step assertions. */
  id: string;
  target: TourTargetId;
  title: string;
  body: string;
  /** Preferred side for the coach card; `cardPosition` flips it when the card
   * would leave the viewport. */
  side: CardSide;
  /** true = the highlighted control stays live (the scrim leaves its hole
   * clickable). Defaults to false: frame it, dim the rest. */
  act?: boolean;
  /** Present on a WAIT step: the card shows "Skip step" instead of "Next" and
   * the walkthrough advances itself when the app reports this happened. */
  waitFor?: TourWait;
  /** A step whose moment has passed is skipped, never shown: the form steps
   * only exist while the form is open, the drawer steps only while a drawer is.
   * This is what makes the walkthrough resumable without a step column — a user
   * who abandoned mid-way restarts at the first step that still applies. */
  when?: (p: TourProgress) => boolean;
};

/** Selector for a step's target. Kept here so the attribute name lives in one
 * file instead of being retyped at every call site. */
export const tourTargetSelector = (id: TourTargetId): string => `[data-tour="${id}"]`;

/** The primary button's label on the final step. */
export const TOUR_FINISH_LABEL = "Start using Mokara";

// Copy rules (docs/design/onboarding-guide-mockup.html §04): name the control by
// its on-screen label in its real casing, say what happens rather than how to
// feel, and state a limit in the same sentence as the feature.
//
// `create-task` is the header's New task button, the one create control that is
// always on screen. Two steps point at it: an empty board gets the WAIT step
// (the walkthrough invites the click), a board with tasks gets the LOOK one.
export const TOUR_STEPS: TourStep[] = [
  {
    id: "switcher",
    target: "container-switcher",
    title: "This is your workspace",
    body: "Everything on the board belongs to the workspace named here. A workspace is private to you and a team is shared. A workspace becomes a team when someone accepts an invite.",
    side: "right",
  },
  {
    id: "create-empty",
    target: "create-task",
    title: "Add your first task",
    body: "New task opens the form. Only the title is required. Click it when you are ready and the tour follows you in.",
    side: "left",
    act: true,
    waitFor: "modal-open",
    when: (p) => p.taskCount === 0,
  },
  {
    id: "create-any",
    target: "create-task",
    title: "Add a task",
    body: "New task is always here, whichever filter you are on. The form it opens is the next part of the tour. Open it, or step past it.",
    side: "left",
    when: (p) => p.taskCount > 0,
  },
  {
    id: "form-fields",
    target: "task-fields",
    title: "Name it",
    body: "Only the title is required. The description under it can use Markdown. You can edit both later from the task.",
    side: "bottom",
    act: true,
    when: (p) => p.modalOpen,
  },
  {
    id: "form-chips",
    target: "task-chips",
    title: "Add the details",
    body: "Status, priority, start and due dates, assignee, project and KPIs, all optional. KPIs are personal: you can only count a task toward your own, up to 100% in total.",
    side: "bottom",
    act: true,
    when: (p) => p.modalOpen,
  },
  {
    id: "form-steps",
    target: "task-steps",
    title: "Break it into steps",
    body: "Type a step and press Enter. The steps become the task's checklist. You can tick, rename and reorder them later, but new ones are only added here.",
    side: "bottom",
    act: true,
    when: (p) => p.modalOpen,
  },
  {
    id: "form-attach",
    target: "task-attach",
    title: "Files ride along",
    body: "Attach images and PDFs here when you create the task. Files that come later can go on a comment.",
    side: "left",
    when: (p) => p.modalOpen,
  },
  {
    id: "form-submit",
    target: "task-submit",
    title: "Create it",
    body: "Click Create task when it reads right. Its steps and files are saved with it, and the tour carries on from the board.",
    side: "left",
    act: true,
    waitFor: "task-created",
    when: (p) => p.modalOpen,
  },
  {
    id: "open-task",
    target: "task-row",
    title: "Open it",
    body: "Click the task you just made. Everything about it is in the panel that slides in.",
    side: "bottom",
    act: true,
    waitFor: "task-opened",
    when: (p) => p.taskCount > 0 && !p.modalOpen,
  },
  {
    id: "drawer-title",
    target: "drawer-title",
    title: "The title and its id",
    body: "Double-click to rename: Enter saves and Esc cancels. The short id above it is how agents and teammates refer to the task.",
    side: "left",
    act: true,
    when: (p) => p.taskOpen,
  },
  {
    id: "drawer-description",
    target: "drawer-description",
    title: "Description",
    body: "Click to edit. Enter saves, Shift+Enter starts a new line and Esc goes back to what was there.",
    side: "left",
    act: true,
    when: (p) => p.taskOpen,
  },
  {
    id: "drawer-chips",
    target: "drawer-chips",
    title: "Change the details",
    body: "Click any value to change it. Assigning someone notifies them, and a task due within 48 hours shows up under the bell.",
    side: "left",
    act: true,
    when: (p) => p.taskOpen,
  },
  {
    id: "drawer-more",
    target: "drawer-more",
    title: "Flag and delete",
    body: "Flag marks a task for attention without changing its status. Delete removes it straight away with its files, so the tour keeps this closed for now.",
    side: "left",
    when: (p) => p.taskOpen,
  },
  {
    id: "drawer-checklist",
    target: "drawer-checklist",
    title: "Checklist",
    body: "The steps you wrote in the form. Tick them off, double-click to rename, and use the arrows to reorder. Tasks without steps don't show this.",
    side: "left",
    act: true,
    when: (p) => p.taskOpen,
  },
  {
    id: "drawer-files",
    target: "drawer-files",
    title: "Files",
    body: "Images show as thumbnails and PDFs as downloads. Only the person who added a file can remove it.",
    side: "left",
    when: (p) => p.taskOpen,
  },
  {
    id: "drawer-composer",
    target: "drawer-composer",
    title: "Comments",
    body: "Press ⌘+Enter to send; Enter alone starts a new line. The paperclip takes images and PDFs. You can edit and delete your own comments.",
    side: "left",
    act: true,
    when: (p) => p.taskOpen,
  },
  {
    id: "board-controls",
    target: "board-controls",
    title: "Filter the board",
    body: "Active, Today, This week and Done choose what is listed. Sort by, at the other end, orders each group. Both stay as you set them while you move around the app.",
    side: "bottom",
    act: true,
    when: (p) => !p.modalOpen,
  },
  {
    id: "bell",
    target: "notifications-bell",
    title: "Invitations and deadlines",
    body: "Teammates invite you by @username, and you accept from here. Tasks due within 48 hours are listed too, red once they are late.",
    side: "left",
    when: (p) => !p.modalOpen,
  },
  {
    id: "nav-team",
    target: "nav-team",
    title: "People and projects",
    body: "Invite people and create projects on the Team page. KPIs are under Analytics. Tasks pick both up from the details you just saw.",
    side: "right",
    when: (p) => !p.modalOpen,
  },
];

// ---- the engine -------------------------------------------------------------

/** Does the app state this WAIT step waits for already hold? */
export function waitSatisfied(step: TourStep, p: TourProgress): boolean {
  switch (step.waitFor) {
    case "modal-open":
      return p.modalOpen;
    case "task-created":
      // The form closed AND a task now exists — creating without submitting
      // (Cancel) does not satisfy it, and neither does a modal that is still up.
      return !p.modalOpen && p.taskCount > 0;
    case "task-opened":
      return p.taskOpen;
    default:
      // A LOOK step: nothing to wait for, never auto-advances.
      return false;
  }
}

/** A step whose moment has passed is skipped, never shown. */
export function stepVisible(step: TourStep, p: TourProgress): boolean {
  return step.when === undefined || step.when(p);
}

/** Where the walkthrough starts. -1 means nothing applies right now. */
export function firstVisibleIndex(steps: TourStep[], p: TourProgress): number {
  for (let i = 0; i < steps.length; i += 1) {
    if (stepVisible(steps[i], p)) return i;
  }
  return -1;
}

/** The next applicable step after `from`. -1 means the walkthrough is over. */
export function nextVisibleIndex(steps: TourStep[], from: number, p: TourProgress): number {
  for (let i = from + 1; i < steps.length; i += 1) {
    if (stepVisible(steps[i], p)) return i;
  }
  return -1;
}

/** Resolve automatic progress during render, without mirroring app state in
 * an effect. Each iteration moves forward, so even all-satisfied steps finish
 * in at most `steps.length` checks. Exhaustion holds the current step: future
 * phases can become visible after the user opens a form or task. */
export function resolvedTourIndex(steps: TourStep[], from: number, p: TourProgress): number {
  let index = from;
  while (index >= 0 && index < steps.length) {
    const step = steps[index];
    if (stepVisible(step, p) && !waitSatisfied(step, p)) break;
    const next = nextVisibleIndex(steps, index, p);
    if (next === -1) break;
    index = next;
  }
  return index;
}

/** The previous applicable step, for Back. -1 means there is none. */
export function prevVisibleIndex(steps: TourStep[], from: number, p: TourProgress): number {
  for (let i = from - 1; i >= 0; i -= 1) {
    if (stepVisible(steps[i], p)) return i;
  }
  return -1;
}

/** The walkthrough's end is the array's LAST step — never "no next step is
 * visible right now".
 *
 * That distinction is the whole fix for the owner's flow bug (2026-09-09): at
 * form-submit the form is open and no task exists, so every later phase is
 * gated off IN THAT SNAPSHOT and the old snapshot-based check handed the finish
 * label ("Start using Mokara") to step 9 of 21 — and its exhaustion rule then
 * wrote `completed`, skipping the entire second half. The remaining phases are
 * not gone, they are waiting on the user; only the array's last step may end
 * the walkthrough by button. */
export function atWalkthroughEnd(steps: TourStep[], index: number): boolean {
  return index === steps.length - 1;
}

/** Everything the visibility rule needs, and nothing it doesn't. Deliberately
 * plain values — no session object, no DOM — so this stays testable. */
export type TourGate = {
  /** The session probe resolved and the user is signed in. */
  authed: boolean;
  /** The reader pressed "Take the tour". It never starts by itself: a first
   * sign-in shows one message, not a message under a walkthrough. */
  started: boolean;
  pathname: string;
  /** The board finished loading — never coach over a spinner, and never coach
   * over a failed load. */
  boardReady: boolean;
  viewportWidth: number;
  /** Dismissed in this tab. Covers the moment between the click and the
   * session atom catching up, and a write that never landed. */
  dismissed: boolean;
};

/** The whole feature in one predicate (PRD-13 §2).
 *
 * Every condition is required, so an unresolved session or a failed board read
 * leaves it closed. */
export function shouldRunTour(gate: TourGate): boolean {
  return (
    gate.authed &&
    !gate.dismissed &&
    gate.started &&
    gate.pathname === TOUR_PATHNAME &&
    gate.boardReady &&
    gate.viewportWidth >= TOUR_MIN_WIDTH
  );
}
