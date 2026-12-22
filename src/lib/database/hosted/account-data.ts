/**
 * Browser-safe client for hosted account export, import and delete-all-data
 * routes. The server owns all data access; this module only speaks JSON over
 * same-origin fetch and attaches the double-submit CSRF header.
 */

import { CSRF_HEADER } from "@/lib/security/constants";
import { readCsrfCookie } from "@/lib/storage/browser";

export type HostedAccountDeps = {
  fetch?: typeof fetch;
  document?: Pick<Document, "cookie"> | null;
};

export type HostedAccountDataErrorCode =
  | "csrf"
  | "auth"
  | "network"
  | "invalid_response"
  | "request_failed";

export class HostedAccountDataError extends Error {
  readonly code: HostedAccountDataErrorCode;
  readonly status?: number;

  constructor(
    code: HostedAccountDataErrorCode,
    message: string,
    status?: number,
  ) {
    super(message);
    this.name = "HostedAccountDataError";
    this.code = code;
    this.status = status;
  }
}

type ErrorEnvelope = { error?: { code?: unknown; message?: unknown } };

function resolveFetch(deps: HostedAccountDeps): typeof fetch {
  const fetchImpl =
    deps.fetch ??
    (typeof globalThis.fetch === "function"
      ? globalThis.fetch.bind(globalThis)
      : null);
  if (!fetchImpl) {
    throw new HostedAccountDataError(
      "network",
      "Could not reach Manan. Check the connection and try again.",
    );
  }
  return fetchImpl;
}

async function errorFromResponse(
  response: Response,
  fallbackMessage: string,
): Promise<HostedAccountDataError> {
  let payload: unknown = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }
  const envelope =
    payload && typeof payload === "object" ? (payload as ErrorEnvelope) : null;
  const rawCode =
    typeof envelope?.error?.code === "string" ? envelope.error.code : "";
  const message =
    typeof envelope?.error?.message === "string" &&
    envelope.error.message.trim()
      ? envelope.error.message.trim()
      : fallbackMessage;
  let code: HostedAccountDataErrorCode = "request_failed";
  if (rawCode === "csrf_failed") code = "csrf";
  else if (
    rawCode === "unauthenticated" ||
    rawCode === "demo_mode" ||
    rawCode === "auth_not_configured" ||
    response.status === 401 ||
    response.status === 403
  ) {
    code = "auth";
  }
  return new HostedAccountDataError(code, message, response.status);
}

function requireJsonObject(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

export type HostedAccountExportPayload = {
  format: "manan-export/v2";
  exportedAt: string;
  user: { id: string; email: string | null; name: string | null };
  data: Record<string, unknown>;
  media: Array<Record<string, unknown>>;
};

/** Download the signed-in user's hosted export payload. */
export async function fetchHostedAccountExport(
  deps: HostedAccountDeps = {},
): Promise<HostedAccountExportPayload> {
  const fetchImpl = resolveFetch(deps);
  let response: Response;
  try {
    response = await fetchImpl("/api/account/export", {
      method: "GET",
      headers: { Accept: "application/json" },
      credentials: "same-origin",
    });
  } catch {
    throw new HostedAccountDataError(
      "network",
      "Could not reach Manan to export your data. Check the connection and try again.",
    );
  }
  if (!response.ok) {
    throw await errorFromResponse(
      response,
      "The hosted export could not be built. Try again shortly.",
    );
  }
  let payload: unknown = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }
  const object = requireJsonObject(payload);
  if (
    !object ||
    object.format !== "manan-export/v2" ||
    !requireJsonObject(object.data)
  ) {
    throw new HostedAccountDataError(
      "invalid_response",
      "Manan returned an unexpected export file.",
    );
  }
  return object as unknown as HostedAccountExportPayload;
}

export type HostedAccountImportSummary = {
  imported: Record<string, number>;
  skippedConflicts: number;
  mediaImported: number;
  mode: "merge" | "replace";
};

/** Send a hosted export payload through the server-side importer. */
export async function importHostedAccountExport(
  payload: Record<string, unknown>,
  options: { mode: "merge" | "replace" },
  deps: HostedAccountDeps = {},
): Promise<HostedAccountImportSummary> {
  const csrf = readCsrfCookie(deps.document);
  if (!csrf) {
    throw new HostedAccountDataError(
      "csrf",
      "The page security token is missing or invalid. Reload the page and try again.",
    );
  }
  const fetchImpl = resolveFetch(deps);
  let response: Response;
  try {
    response = await fetchImpl("/api/account/import", {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        [CSRF_HEADER]: csrf,
      },
      credentials: "same-origin",
      body: JSON.stringify({ ...payload, mode: options.mode }),
    });
  } catch {
    throw new HostedAccountDataError(
      "network",
      "Could not reach Manan to import your data. Check the connection and try again.",
    );
  }
  if (!response.ok) {
    throw await errorFromResponse(
      response,
      "The import could not be completed. Try again.",
    );
  }
  let raw: unknown = null;
  try {
    raw = await response.json();
  } catch {
    raw = null;
  }
  const object = requireJsonObject(raw);
  if (!object || !requireJsonObject(object.imported)) {
    throw new HostedAccountDataError(
      "invalid_response",
      "Manan returned an unexpected import summary.",
    );
  }
  const imported: Record<string, number> = {};
  for (const [table, count] of Object.entries(
    object.imported as Record<string, unknown>,
  )) {
    if (typeof count === "number" && Number.isFinite(count)) {
      imported[table] = count;
    }
  }
  return {
    imported,
    skippedConflicts:
      typeof object.skippedConflicts === "number" &&
      Number.isFinite(object.skippedConflicts)
        ? object.skippedConflicts
        : 0,
    mediaImported:
      typeof object.mediaImported === "number" &&
      Number.isFinite(object.mediaImported)
        ? object.mediaImported
        : 0,
    mode: object.mode === "merge" ? "merge" : "replace",
  };
}

export type HostedDeleteAllDataResult = {
  counts: Record<string, number>;
  storageObjectsRemoved: number;
};

/** Ask the server to clear hosted study content and media (account stays). */
export async function deleteHostedAccountData(
  deps: HostedAccountDeps = {},
): Promise<HostedDeleteAllDataResult> {
  const csrf = readCsrfCookie(deps.document);
  if (!csrf) {
    throw new HostedAccountDataError(
      "csrf",
      "The page security token is missing or invalid. Reload the page and try again.",
    );
  }
  const fetchImpl = resolveFetch(deps);
  let response: Response;
  try {
    response = await fetchImpl("/api/account/data/delete", {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        [CSRF_HEADER]: csrf,
      },
      credentials: "same-origin",
      body: JSON.stringify({ confirm: "DELETE" }),
    });
  } catch {
    throw new HostedAccountDataError(
      "network",
      "Could not reach Manan to delete your hosted data. Check the connection and try again.",
    );
  }
  if (!response.ok) {
    throw await errorFromResponse(
      response,
      "The hosted data could not be deleted. Try again.",
    );
  }
  let raw: unknown = null;
  try {
    raw = await response.json();
  } catch {
    raw = null;
  }
  const object = requireJsonObject(raw);
  if (!object || !requireJsonObject(object.counts)) {
    throw new HostedAccountDataError(
      "invalid_response",
      "Manan returned an unexpected delete summary.",
    );
  }
  const counts: Record<string, number> = {};
  for (const [table, count] of Object.entries(
    object.counts as Record<string, unknown>,
  )) {
    if (typeof count === "number" && Number.isFinite(count)) {
      counts[table] = count;
    }
  }
  return {
    counts,
    storageObjectsRemoved:
      typeof object.storageObjectsRemoved === "number" &&
      Number.isFinite(object.storageObjectsRemoved)
        ? object.storageObjectsRemoved
        : 0,
  };
}
