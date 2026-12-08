import { NextResponse } from "next/server";
import { z } from "zod";

import { hasValidCsrfToken } from "@/lib/security/csrf";
import { PrivateAddressError } from "@/lib/security/ip";
import {
  fetchPublicText,
  SafeFetchError,
} from "@/lib/security/safe-fetch";
import { checkRateLimit, RATE_LIMIT_MAX_REQUESTS } from "./rate-limit";
import { getClientIp } from "./request-ip";

const BodySchema = z.object({
  url: z.string().trim().min(1).max(2048),
});

/**
 * URL ingestion is opt-in in production. Node's DNS resolver and egress path
 * differ per deployment; an operator must verify SSRF controls before enabling
 * this route. Development/E2E remains enabled so the flow is exercisable.
 */
function extractionEnabled(): boolean {
  if (process.env.EXTRACT_URL_ENABLED === "true") return true;
  if (process.env.EXTRACT_URL_ENABLED === "false") return false;
  return process.env.NODE_ENV !== "production";
}

/**
 * Extract readable text from HTML content.
 * Removes scripts, styles, navigation, and other boilerplate.
 */
function extractTextFromHtml(html: string, url: string): { title: string; text: string } {
  const titleMatch = html.match(/<title[^>]*>([^<]*)<\/title>/i);
  let title = titleMatch?.[1]?.trim() || "";

  let cleaned = html
    .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, "")
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, "")
    .replace(/<nav[^>]*>[\s\S]*?<\/nav>/gi, "")
    .replace(/<header[^>]*>[\s\S]*?<\/header>/gi, "")
    .replace(/<footer[^>]*>[\s\S]*?<\/footer>/gi, "")
    .replace(/<aside[^>]*>[\s\S]*?<\/aside>/gi, "");

  cleaned = cleaned
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/p>/gi, "\n\n")
    .replace(/<\/div>/gi, "\n")
    .replace(/<\/h[1-6]>/gi, "\n\n")
    .replace(/<li[^>]*>/gi, "\n• ")
    .replace(/<[^>]+>/g, "");

  cleaned = cleaned
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)));

  cleaned = cleaned
    .split("\n")
    .map((line) => line.replace(/[ \t]+/g, " ").trim())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  if (!title) {
    try {
      title = new URL(url).hostname;
    } catch {
      title = "Untitled page";
    }
  }

  return { title, text: cleaned };
}

function errorResponse(error: unknown): NextResponse {
  if (error instanceof PrivateAddressError) {
    return NextResponse.json(
      { error: "Cannot fetch private/internal URLs." },
      { status: 403 },
    );
  }

  if (error instanceof SafeFetchError) {
    switch (error.code) {
      case "timeout":
        return NextResponse.json(
          { error: "Request timed out after 15 seconds." },
          { status: 408 },
        );
      case "too-large":
        return NextResponse.json(
          { error: "Page is too large (exceeds 2 MB)." },
          { status: 413 },
        );
      case "content-type":
        return NextResponse.json(
          {
            error:
              "Unsupported content type. Only HTML and text pages are supported.",
          },
          { status: 415 },
        );
      case "protocol":
        return NextResponse.json(
          { error: "Only HTTP and HTTPS URLs are supported." },
          { status: 400 },
        );
      case "redirect":
        return NextResponse.json(
          { error: "Too many redirects or invalid redirect." },
          { status: 502 },
        );
      case "upstream":
        return NextResponse.json(
          { error: `Server returned ${error.status}.` },
          {
            status:
              error.status >= 400 && error.status <= 599 ? error.status : 502,
          },
        );
    }
  }

  return NextResponse.json(
    { error: "Extraction failed." },
    { status: 500 },
  );
}

export async function POST(request: Request) {
  if (!extractionEnabled()) {
    return NextResponse.json(
      { error: "URL extraction is not enabled on this deployment." },
      { status: 404 },
    );
  }

  // A JSON content type forces a CORS preflight for cross-origin browsers,
  // which prevents a classic form/text CSRF request from reaching the proxy.
  const requestType = request.headers.get("content-type") ?? "";
  if (!requestType.toLowerCase().startsWith("application/json")) {
    return NextResponse.json(
      { error: "Content-Type must be application/json." },
      { status: 415 },
    );
  }

  const declaredLength = Number(request.headers.get("content-length") ?? "0");
  if (Number.isFinite(declaredLength) && declaredLength > 4_096) {
    return NextResponse.json(
      { error: "Request body is too large." },
      { status: 413 },
    );
  }

  const clientIp = getClientIp(request);
  const limit = checkRateLimit(clientIp);
  if (!limit.allowed) {
    return NextResponse.json(
      {
        error: `Too many requests. Limit is ${RATE_LIMIT_MAX_REQUESTS} per minute. Try again in ${limit.retryAfterSeconds}s.`,
      },
      { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } },
    );
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsedBody = BodySchema.safeParse(rawBody);
  if (!parsedBody.success) {
    return NextResponse.json({ error: "URL is required." }, { status: 400 });
  }

  let parsedUrl: URL;
  try {
    parsedUrl = new URL(parsedBody.data.url);
  } catch {
    return NextResponse.json(
      { error: "Invalid URL format." },
      { status: 400 },
    );
  }
  if (parsedUrl.protocol !== "http:" && parsedUrl.protocol !== "https:") {
    return NextResponse.json(
      { error: "Only HTTP and HTTPS URLs are supported." },
      { status: 400 },
    );
  }

  if (!hasValidCsrfToken(request)) {
    return NextResponse.json(
      { error: "Missing or invalid CSRF token. Reload the page and retry." },
      { status: 403 },
    );
  }

  try {
    const fetched = await fetchPublicText(parsedUrl.toString());
    const result =
      fetched.contentType === "text/plain" ||
      fetched.contentType === "text/markdown"
        ? { title: new URL(fetched.url).hostname, text: fetched.text }
        : extractTextFromHtml(fetched.text, fetched.url);

    if (!result.text.trim()) {
      return NextResponse.json(
        { error: "Page contains no readable text content." },
        { status: 422 },
      );
    }

    return NextResponse.json({
      title: result.title,
      text: result.text,
      url: fetched.url,
    });
  } catch (error) {
    return errorResponse(error);
  }
}
