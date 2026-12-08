import http from "node:http";
import https from "node:https";
import { resolvePublicHost, pinnedLookup, PrivateAddressError } from "./ip";

export const MAX_RESPONSE_BYTES = 2 * 1024 * 1024;
export const MAX_REDIRECTS = 3;
export const REQUEST_TIMEOUT_MS = 15_000;
export const ALLOWED_CONTENT_TYPES = [
  "text/html",
  "application/xhtml+xml",
  "text/plain",
  "text/markdown",
] as const;

export type SafeFetchResult = {
  url: string;
  status: number;
  contentType: string;
  text: string;
};

export class SafeFetchError extends Error {
  code: "timeout" | "upstream" | "content-type" | "too-large" | "protocol" | "redirect";
  status: number;
  constructor(
    code: SafeFetchError["code"],
    message: string,
    status = 502,
  ) {
    super(message);
    this.name = "SafeFetchError";
    this.code = code;
    this.status = status;
  }
}

export function requestOnce(
  url: URL,
  address: { address: string; family: 4 | 6 },
): Promise<{ status: number; headers: http.IncomingHttpHeaders; body: string }> {
  return new Promise((resolve, reject) => {
    const isHttps = url.protocol === "https:";
    const transport = isHttps ? https : http;
    const signal = AbortSignal.timeout(REQUEST_TIMEOUT_MS);
    const request = transport.request(
      {
        protocol: url.protocol,
        hostname: url.hostname,
        port: url.port || undefined,
        path: `${url.pathname}${url.search}`,
        method: "GET",
        signal,
        lookup: pinnedLookup({
          hostname: url.hostname,
          address: address.address,
          family: address.family,
        }) as never,
        servername: isHttps ? url.hostname : undefined,
        headers: {
          "User-Agent": "NoNotes/1.0 (Study Material Ingestion)",
          Accept: ALLOWED_CONTENT_TYPES.join(","),
          "Accept-Encoding": "identity",
        },
      },
      (response) => {
        const status = response.statusCode ?? 0;
        const encoding = String(response.headers["content-encoding"] ?? "identity").toLowerCase();
        if (encoding !== "identity") {
          response.destroy();
          reject(new SafeFetchError("content-type", "Compressed responses are not supported.", 415));
          return;
        }

        const chunks: Buffer[] = [];
        let size = 0;
        response.on("data", (chunk: Buffer) => {
          size += chunk.length;
          if (size > MAX_RESPONSE_BYTES) {
            response.destroy();
            reject(new SafeFetchError("too-large", "Page is over the 2 MB limit.", 413));
            return;
          }
          chunks.push(chunk);
        });
        response.on("end", () => {
          resolve({
            status,
            headers: response.headers,
            body: Buffer.concat(chunks).toString("utf8"),
          });
        });
        response.on("error", (error) => reject(error));
      },
    );

    request.on("error", () => {
      if (signal.aborted) {
        reject(new SafeFetchError("timeout", "Request timed out after 15 seconds.", 408));
      } else {
        reject(new SafeFetchError("upstream", "Could not fetch the URL.", 502));
      }
    });
    request.end();
  });
}

/** Fetch a public HTTP(S) text resource with DNS pinning and hard limits. */
export async function fetchPublicText(initialUrl: string): Promise<SafeFetchResult> {
  let current = initialUrl;

  for (let redirectCount = 0; redirectCount <= MAX_REDIRECTS; redirectCount += 1) {
    let parsed: URL;
    try {
      parsed = new URL(current);
    } catch {
      throw new SafeFetchError("protocol", "Invalid URL.", 400);
    }
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      throw new SafeFetchError("protocol", "Only HTTP and HTTPS URLs are supported.", 400);
    }
    if (parsed.username || parsed.password) {
      throw new SafeFetchError("protocol", "URLs with credentials are not supported.", 400);
    }
    if (parsed.port && parsed.port !== "80" && parsed.port !== "443") {
      throw new SafeFetchError("protocol", "Only standard HTTP(S) ports are supported.", 400);
    }

    const resolution = await resolvePublicHost(parsed.hostname);
    const response = await requestOnce(parsed, resolution);

    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.location;
      if (!location) {
        throw new SafeFetchError("redirect", "Redirect had no Location header.");
      }
      current = new URL(location, parsed).toString();
      continue;
    }

    if (response.status < 200 || response.status >= 300) {
      throw new SafeFetchError(
        "upstream",
        `The remote server returned ${response.status}.`,
        response.status,
      );
    }

    const contentType = String(response.headers["content-type"] ?? "")
      .split(";")[0]
      .trim()
      .toLowerCase();
    if (!(ALLOWED_CONTENT_TYPES as readonly string[]).includes(contentType)) {
      throw new SafeFetchError("content-type", "Unsupported content type.", 415);
    }

    return {
      url: parsed.toString(),
      status: response.status,
      contentType,
      text: response.body,
    };
  }

  throw new SafeFetchError("redirect", "Too many redirects.");
}

export { PrivateAddressError };
