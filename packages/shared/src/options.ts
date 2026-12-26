// The fixed choices the server stores and the web app shows. A new choice goes
// here first; TypeScript then points at every label that still needs a word.
// Several are also checked by the database, so a new one needs a migration.

export const TASK_STATUSES = ["todo", "in_progress", "done", "canceled"] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];

/** Tasks and support tickets share these. */
export const PRIORITIES = ["low", "medium", "high"] as const;
export type Priority = (typeof PRIORITIES)[number];

export const WORKSPACE_KINDS = ["workspace", "team"] as const;
export type WorkspaceKind = (typeof WORKSPACE_KINDS)[number];
export const TEAM_ROLES = ["owner", "member"] as const;
export type TeamRole = (typeof TEAM_ROLES)[number];
/** Who a project or KPI is for. */
export const SCOPES = ["team", "personal"] as const;
export type Scope = (typeof SCOPES)[number];

export const INVITATION_STATUSES = ["pending", "accepted", "declined", "expired"] as const;
export type InvitationStatus = (typeof INVITATION_STATUSES)[number];
export const TOUR_STATES = ["completed", "skipped"] as const;
export type TourState = (typeof TOUR_STATES)[number];
export const SOCIAL_PROVIDERS = ["google", "github"] as const;
export type SocialProvider = (typeof SOCIAL_PROVIDERS)[number];

export const KPI_MEASUREMENTS = ["number", "percentage", "money"] as const;
export type KpiMeasurement = (typeof KPI_MEASUREMENTS)[number];

export const TICKET_STATUSES = ["open", "in_progress", "waiting", "resolved"] as const;
export type TicketStatus = (typeof TICKET_STATUSES)[number];
export const TICKET_TYPES = ["Report a bug", "Request a feature", "Billing", "Other"] as const;
export type TicketType = (typeof TICKET_TYPES)[number];

export const UAT_ENVIRONMENTS = ["production", "staging", "preview", "local"] as const;
export type UatEnvironment = (typeof UAT_ENVIRONMENTS)[number];
export const UAT_RUN_STATUSES = ["running", "passed", "failed", "blocked"] as const;
export type UatRunStatus = (typeof UAT_RUN_STATUSES)[number];
export const UAT_STEP_STATUSES = ["passed", "failed", "blocked", "skipped"] as const;
export type UatStepStatus = (typeof UAT_STEP_STATUSES)[number];

export const IMAGE_TYPES = ["image/png", "image/jpeg", "image/gif", "image/webp"] as const;
export const UPLOAD_TYPES = [...IMAGE_TYPES, "application/pdf"] as const;
