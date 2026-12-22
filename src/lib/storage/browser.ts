/**
 * Browser-safe helpers for moving note images through the hosted storage
 * routes. No server-only imports live here so client components can use it.
 *
 * The flow mirrors `app/api/uploads/*`:
 *   sign (JSON + CSRF) -> PUT signed URL -> complete (JSON + CSRF).
 * Reads go through `GET /api/uploads/download?assetId=`.
 */

import { CSRF_COOKIE, CSRF_HEADER } from "@/lib/security/constants";

export const HOSTED_MEDIA_MIME_TYPES = ["image/png", "image/jpeg"] as const;
export type HostedMediaMimeType = (typeof HOSTED_MEDIA_MIME_TYPES)[number];

/** Keep in step with `PAID_MAX_UPLOAD_BYTES` in `lib/storage/uploads.ts`. */
export const HOSTED_MEDIA_MAX_BYTES = 25 * 1024 * 1024;

export type HostedUploadErrorCode =
  | "invalid_input"
  | "upgrade_required"
  | "auth"
  | "csrf"
  | "rate_limit"
  | "upload_failed"
  | "download_failed"
  | "not_found";

export class HostedUploadError extends Error {
  readonly code: HostedUploadErrorCode;
  readonly status?: number;

  constructor(
    code: HostedUploadErrorCode,
    message: string,
    status?: number,
  ) {
    super(message);
    this.name = "HostedUploadError";
    this.code = code;
    this.status = status;
  }
}

export type HostedMediaDeps = {
  fetch?: typeof fetch;
  document?: Pick<Document, "cookie"> | null;
  now?: () => number;
};

export function readCsrfCookie(
  doc?: Pick<Document, "cookie"> | null,
): string | null {
  const target =
    doc !== undefined
      ? doc
      : typeof document !== "undefined"
        ? document
        : null;
  if (!target) return null;
  for (const part of target.cookie.split(";")) {
    const trimmed = part.trim();
    const prefix = `${CSRF_COOKIE}=`;
    if (trimmed.startsWith(prefix)) {
      return decodeURIComponent(trimmed.slice(prefix.length));
    }
  }
  return null;
}

function resolveFetch(deps: HostedMediaDeps): typeof fetch {
  const fetchImpl =
    deps.fetch ??
    (typeof globalThis.fetch === "function"
      ? globalThis.fetch.bind(globalThis)
      : null);
  if (!fetchImpl) {
    throw new HostedUploadError(
      "upload_failed",
      "Could not reach Manan. Check your connection and try again.",
    );
  }
  return fetchImpl;
}

function isHostedMediaMimeType(value: string): value is HostedMediaMimeType {
  return (HOSTED_MEDIA_MIME_TYPES as readonly string[]).includes(value);
}

type ErrorEnvelope = { error?: { code?: unknown; message?: unknown } };

async function parseErrorResponse(
  response: Response,
  fallbackMessage: string,
  fallbackCode: HostedUploadErrorCode,
): Promise<HostedUploadError> {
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
    typeof envelope?.error?.message === "string" && envelope.error.message.trim()
      ? envelope.error.message.trim()
      : fallbackMessage;

  let code = fallbackCode;
  if (rawCode === "csrf_failed") code = "csrf";
  else if (
    rawCode === "unauthenticated" ||
    rawCode === "demo_mode" ||
    response.status === 401
  ) {
    code = "auth";
  } else if (rawCode === "upgrade_required") code = "upgrade_required";
  else if (rawCode === "rate_limit" || response.status === 429) {
    code = "rate_limit";
  } else if (response.status === 404) code = "not_found";

  return new HostedUploadError(code, message, response.status);
}

function normalizeBytes(bytes: ArrayBuffer | Uint8Array): Uint8Array {
  if (bytes instanceof Uint8Array) return bytes;
  if (bytes instanceof ArrayBuffer) return new Uint8Array(bytes);
  throw new HostedUploadError("invalid_input", "Image bytes are required.");
}

function defaultFileName(mimeType: HostedMediaMimeType): string {
  return mimeType === "image/png" ? "note-image.png" : "note-image.jpg";
}

export type HostedMediaUploadInput = {
  bytes: ArrayBuffer | Uint8Array;
  mimeType: HostedMediaMimeType;
  fileName?: string;
  width?: number;
  height?: number;
};

export type HostedMediaUploadResult = {
  assetId: string;
  storagePath: string;
  mimeType: HostedMediaMimeType;
  sizeBytes: number;
  width?: number;
  height?: number;
};

function requireJsonObject(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

/**
 * Upload one note image: sign, PUT bytes to the private bucket, then complete
 * the media_assets row. Validates size and MIME type before any network call.
 */
export async function uploadHostedMedia(
  input: HostedMediaUploadInput,
  deps: HostedMediaDeps = {},
): Promise<HostedMediaUploadResult> {
  const bytes = normalizeBytes(input.bytes);
  if (bytes.byteLength === 0) {
    throw new HostedUploadError("invalid_input", "The image file is empty.");
  }
  if (bytes.byteLength > HOSTED_MEDIA_MAX_BYTES) {
    throw new HostedUploadError(
      "invalid_input",
      "Images must be 25 MB or smaller.",
    );
  }
  if (!isHostedMediaMimeType(input.mimeType)) {
    throw new HostedUploadError(
      "invalid_input",
      "Only PNG and JPEG images can be uploaded.",
    );
  }
  const mimeType = input.mimeType;
  const fileName =
    typeof input.fileName === "string" && input.fileName.trim()
      ? input.fileName.trim()
      : defaultFileName(mimeType);
  const csrf = readCsrfCookie(deps.document);
  if (!csrf) {
    throw new HostedUploadError(
      "csrf",
      "The page security token is missing or invalid. Reload the page and try again.",
    );
  }
  const fetchImpl = resolveFetch(deps);
  const sizeBytes = bytes.byteLength;

  let signResponse: Response;
  try {
    signResponse = await fetchImpl("/api/uploads/sign", {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        [CSRF_HEADER]: csrf,
      },
      credentials: "same-origin",
      body: JSON.stringify({ fileName, mimeType, sizeBytes }),
    });
  } catch {
    throw new HostedUploadError(
      "upload_failed",
      "Could not reach Manan to start the upload. Check the connection and try again.",
    );
  }
  if (!signResponse.ok) {
    throw await parseErrorResponse(
      signResponse,
      "Could not prepare the upload. Try again.",
      "upload_failed",
    );
  }
  let signPayload: Record<string, unknown> | null = null;
  try {
    signPayload = requireJsonObject(await signResponse.json());
  } catch {
    signPayload = null;
  }
  const assetId = signPayload?.assetId;
  const path = signPayload?.path;
  const signedUrl = signPayload?.signedUrl;
  if (
    typeof assetId !== "string" ||
    !assetId ||
    typeof path !== "string" ||
    !path ||
    typeof signedUrl !== "string" ||
    !signedUrl
  ) {
    throw new HostedUploadError(
      "upload_failed",
      "Manan returned an incomplete upload ticket. Try again.",
      signResponse.status,
    );
  }

  let putResponse: Response;
  try {
    putResponse = await fetchImpl(signedUrl, {
      method: "PUT",
      headers: { "Content-Type": mimeType },
      body: bytes as unknown as BodyInit,
    });
  } catch {
    throw new HostedUploadError(
      "upload_failed",
      "The image could not be uploaded. Check the connection and try again.",
    );
  }
  if (!putResponse.ok) {
    throw new HostedUploadError(
      "upload_failed",
      "The image could not be uploaded. Try again.",
      putResponse.status,
    );
  }

  const completeBody: Record<string, unknown> = {
    assetId,
    path,
    fileName,
    mimeType,
    sizeBytes,
  };
  if (typeof input.width === "number") completeBody.width = input.width;
  if (typeof input.height === "number") completeBody.height = input.height;

  let completeResponse: Response;
  try {
    completeResponse = await fetchImpl("/api/uploads/complete", {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        [CSRF_HEADER]: csrf,
      },
      credentials: "same-origin",
      body: JSON.stringify(completeBody),
    });
  } catch {
    throw new HostedUploadError(
      "upload_failed",
      "Could not finish saving the image. Check the connection and try again.",
    );
  }
  if (!completeResponse.ok) {
    throw await parseErrorResponse(
      completeResponse,
      "Could not finish saving the image. Try again.",
      "upload_failed",
    );
  }
  let completePayload: Record<string, unknown> | null = null;
  try {
    completePayload = requireJsonObject(await completeResponse.json());
  } catch {
    completePayload = null;
  }
  const asset = requireJsonObject(completePayload?.asset);
  const confirmedId = asset?.id;
  const confirmedPath = asset?.storagePath;
  const confirmedMime = asset?.mimeType;
  const confirmedSize = asset?.sizeBytes;
  if (
    typeof confirmedId !== "string" ||
    !confirmedId ||
    typeof confirmedPath !== "string" ||
    !confirmedPath ||
    typeof confirmedMime !== "string" ||
    typeof confirmedSize !== "number" ||
    !Number.isFinite(confirmedSize)
  ) {
    throw new HostedUploadError(
      "upload_failed",
      "Manan returned an incomplete upload receipt. Try again.",
      completeResponse.status,
    );
  }

  const result: HostedMediaUploadResult = {
    assetId: confirmedId,
    storagePath: confirmedPath,
    mimeType: confirmedMime as HostedMediaMimeType,
    sizeBytes: confirmedSize,
  };
  if (typeof input.width === "number") result.width = input.width;
  if (typeof input.height === "number") result.height = input.height;
  return result;
}

export type HostedMediaDownload = {
  bytes: Uint8Array;
  mimeType: string;
  width: number | null;
  height: number | null;
  createdAt: number;
};

function parseOptionalInt(value: string | null): number | null {
  if (value === null) return null;
  const trimmed = value.trim();
  if (!/^\d+$/.test(trimmed)) return null;
  const parsed = Number(trimmed);
  return Number.isSafeInteger(parsed) ? parsed : null;
}

/**
 * Fetch one stored media_assets object by id for the signed-in account.
 * Returns null for 404 so callers can show the missing state.
 */
export async function downloadHostedMedia(
  assetId: string,
  deps: HostedMediaDeps = {},
): Promise<HostedMediaDownload | null> {
  if (typeof assetId !== "string" || !assetId.trim()) {
    throw new HostedUploadError("invalid_input", "A media id is required.");
  }
  const fetchImpl = resolveFetch(deps);
  let response: Response;
  try {
    response = await fetchImpl(
      `/api/uploads/download?assetId=${encodeURIComponent(assetId.trim())}`,
      {
        method: "GET",
        headers: { Accept: "image/png, image/jpeg, application/pdf" },
        credentials: "same-origin",
      },
    );
  } catch {
    throw new HostedUploadError(
      "download_failed",
      "Could not load the image. Check the connection and try again.",
    );
  }
  if (response.status === 404) return null;
  if (!response.ok) {
    throw await parseErrorResponse(
      response,
      "Could not load the image. Try again.",
      "download_failed",
    );
  }
  let buffer: ArrayBuffer;
  try {
    buffer = await response.arrayBuffer();
  } catch {
    throw new HostedUploadError(
      "download_failed",
      "The image could not be read. Try again.",
      response.status,
    );
  }
  const bytes = new Uint8Array(buffer);
  const contentType = response.headers.get("content-type") ?? "";
  const mimeType =
    contentType.split(";")[0]?.trim() || "application/octet-stream";
  const width = parseOptionalInt(response.headers.get("x-manan-width"));
  const height = parseOptionalInt(response.headers.get("x-manan-height"));
  const createdAt =
    parseOptionalInt(response.headers.get("x-manan-created-at")) ??
    (deps.now ?? Date.now)();
  return { bytes, mimeType, width, height, createdAt };
}
