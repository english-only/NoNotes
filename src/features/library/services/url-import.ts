"use client";

/**
 * URL import for the Library. It uses the one server route and keeps the
 * double-submit CSRF token and same-origin contract intact. The sentence the
 * caller shows is the disclosure from SPEC [10.16].
 */

import { CSRF_COOKIE, CSRF_HEADER } from "@/lib/security/constants";

export const URL_DISCLOSURE =
  "The page is fetched by the Manan server, so the page host sees the request and your IP address. Its logs are outside Manan's control. Nothing is stored on the server; the text comes back to this device.";

export type UrlImportResult = { text: string; title: string; url: string };

function readCsrf(): string | null {
  if (typeof document === "undefined") return null;
  const match = document.cookie
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${CSRF_COOKIE}=`));
  return match ? decodeURIComponent(match.slice(CSRF_COOKIE.length + 1)) : null;
}

export async function importFromUrl(
  rawUrl: string,
  options: { signal?: AbortSignal } = {},
): Promise<UrlImportResult> {
  const url = rawUrl.trim();
  if (!url) throw new Error("Paste a URL first.");
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    throw new Error("That is not a full URL. It must start with http:// or https://.");
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error("Only http and https URLs can be imported.");
  }

  const csrf = readCsrf();
  if (!csrf) {
    throw new Error("The page security token is missing. Reload the page and try again.");
  }

  let response: Response;
  try {
    response = await fetch("/api/extract-url", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        [CSRF_HEADER]: csrf,
      },
      body: JSON.stringify({ url }),
      signal: options.signal,
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") {
      throw new Error("The import was cancelled.");
    }
    throw new Error("Could not reach the Manan server. Check the connection and try again.");
  }

  const payload = (await response.json().catch(() => null)) as
    | { text?: string; title?: string; url?: string; error?: string }
    | null;

  if (!response.ok) {
    throw new Error(payload?.error ?? `The page could not be fetched (HTTP ${response.status}).`);
  }
  if (!payload?.text?.trim()) {
    throw new Error("That page had no readable text.");
  }

  return {
    text: payload.text,
    title: payload.title?.trim() || parsed.hostname,
    url: payload.url ?? url,
  };
}
