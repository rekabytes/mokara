// What went wrong talking to the API. The codes and their words are the shared
// list in @mokara/shared/errors; this file reads an answer and picks the rule.
import {
  ERROR_RULES,
  type ErrorAction,
  type ErrorKind,
  type ErrorRule,
} from "@mokara/shared/errors";

export type ApiError = {
  error: string;
  message: string;
  status: number;
};

export function isApiError(e: unknown): e is ApiError {
  return (
    typeof e === "object" &&
    e !== null &&
    "error" in e &&
    typeof e.error === "string" &&
    "message" in e &&
    typeof e.message === "string" &&
    "status" in e &&
    typeof e.status === "number" &&
    Number.isInteger(e.status) &&
    (e.status === 0 || (e.status >= 100 && e.status <= 599))
  );
}

const STATUS_FALLBACK: Record<number, string> = {
  400: "invalid_input",
  401: "not_authenticated",
  403: "forbidden",
  404: "not_found",
  409: "invalid_input",
  413: "file_too_large",
  422: "invalid_input",
  500: "internal_error",
  502: "network_error",
  503: "service_unavailable",
};

const UNKNOWN: ErrorRule = {
  kind: "unknown",
  action: "inline",
  message: "Something went wrong.",
};

export type NormalizedError = {
  /** API code (`forbidden`), or `network_error` / `unknown`. */
  code: string;
  kind: ErrorKind;
  /** HTTP status; 0 = never reached the server. */
  status: number;
  /** Safe to render. Server copy when it's specific, ours otherwise. */
  message: string;
  action: ErrorAction;
  retryable: boolean;
  /** The original throw, for logging/telemetry. */
  cause: unknown;
};

/**
 * Turn anything thrown (API payload, `TypeError` from fetch, a bare Error, a
 * string) into a NormalizedError. `fallback` only replaces the copy when the
 * code is genuinely unmapped — page-specific wording shouldn't hide a real,
 * well-known error.
 */
export function normalizeError(e: unknown, fallback?: string): NormalizedError {
  let code = "unknown";
  let status = 0;
  let serverMessage = "";

  if (isApiError(e)) {
    code = e.error;
    status = e.status;
    serverMessage = e.message.trim();
  }

  // Only own entries are rules: provider-controlled codes may match Object's
  // prototype keys. Network failures are classified at the API boundary;
  // an arbitrary TypeError here may instead be a programming error.
  const known = Object.hasOwn(ERROR_RULES, code) ? ERROR_RULES[code] : undefined;
  const statusCode = STATUS_FALLBACK[status];
  const rule = known ?? (statusCode ? ERROR_RULES[statusCode] : undefined) ?? UNKNOWN;
  const mapped = Boolean(known);

  let message: string;
  if (mapped && rule.serverSays && serverMessage && serverMessage !== code) {
    message = serverMessage;
  } else if (mapped) {
    message = rule.message;
  } else {
    // Unexpected exceptions and unknown server copy can contain internals.
    // Keep them in cause; only allowlisted rules may display server messages.
    message = fallback?.trim() || rule.message;
  }

  return {
    code: mapped ? code : (STATUS_FALLBACK[status] ?? code),
    kind: rule.kind,
    status,
    message,
    action: rule.action,
    retryable: rule.action === "retry",
    cause: e,
  };
}

/** Message only — for the call sites that just need a string to render. */
export function describeError(e: unknown, fallback?: string): string {
  return normalizeError(e, fallback).message;
}

/**
 * A client-side validation message shaped like a server error, so pages that
 * already have one error channel can keep using it (e.g. "Team name is
 * required" before any request is made).
 */
export function manualError(message: string): NormalizedError {
  return {
    code: "client_validation",
    kind: "input",
    status: 0,
    message,
    action: "inline",
    retryable: false,
    cause: null,
  };
}
