import { beforeEach, describe, expect, it, vi } from "vitest";

import { PrivateAddressError } from "@/lib/security/ip";
import { fetchPublicText, SafeFetchError } from "@/lib/security/safe-fetch";
import { POST } from "./route";
import { __resetRateLimiterForTests } from "./rate-limit";

vi.mock("@/lib/security/safe-fetch", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/security/safe-fetch")>();
  return { ...actual, fetchPublicText: vi.fn() };
});

const mockedFetch = vi.mocked(fetchPublicText);

const CSRF_TOKEN = "test-csrf-token";

function createRequest(
  body: unknown,
  contentType = "application/json",
  csrfToken = CSRF_TOKEN,
): Request {
  return new Request("http://localhost/api/extract-url", {
    method: "POST",
    headers: {
      "Content-Type": contentType,
      Cookie: `nonotes-csrf=${CSRF_TOKEN}`,
      "x-nonotes-csrf": csrfToken,
    },
    body: JSON.stringify(body),
  });
}

function htmlPage(title: string, text: string) {
  return {
    url: "https://example.com/",
    status: 200,
    contentType: "text/html",
    text: `<html><head><title>${title}</title></head><body><p>${text}</p></body></html>`,
  };
}

describe("POST /api/extract-url", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    __resetRateLimiterForTests();
    delete process.env.EXTRACT_URL_ENABLED;
  });

  it("extracts text from a valid HTML page", async () => {
    mockedFetch.mockResolvedValueOnce(htmlPage("Test Page", "Hello world"));

    const response = await POST(createRequest({ url: "https://example.com" }));
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data.title).toBe("Test Page");
    expect(data.text).toContain("Hello world");
  });

  it("rejects missing URL", async () => {
    const response = await POST(createRequest({}));
    expect(response.status).toBe(400);
    const data = await response.json();
    expect(data.error).toContain("URL is required");
  });

  it("rejects invalid URL format", async () => {
    const response = await POST(createRequest({ url: "not-a-url" }));
    expect(response.status).toBe(400);
  });

  it("returns 403 when the safe resolver rejects a private destination", async () => {
    mockedFetch.mockRejectedValueOnce(new PrivateAddressError());

    const response = await POST(
      createRequest({ url: "http://127.0.0.1/admin" }),
    );
    expect(response.status).toBe(403);
    const data = await response.json();
    expect(data.error).toContain("private");
  });

  it("returns 408 on timeout", async () => {
    mockedFetch.mockRejectedValueOnce(
      new SafeFetchError("timeout", "timed out", 408),
    );
    const response = await POST(createRequest({ url: "https://slow.example" }));
    expect(response.status).toBe(408);
  });

  it("returns 413 for an oversized page", async () => {
    mockedFetch.mockRejectedValueOnce(
      new SafeFetchError("too-large", "too large", 413),
    );
    const response = await POST(createRequest({ url: "https://example.com/huge" }));
    expect(response.status).toBe(413);
  });

  it("returns 415 for an unsupported content type", async () => {
    mockedFetch.mockRejectedValueOnce(
      new SafeFetchError("content-type", "pdf", 415),
    );
    const response = await POST(
      createRequest({ url: "https://example.com/file.pdf" }),
    );
    expect(response.status).toBe(415);
  });

  it("preserves an upstream 404 status", async () => {
    mockedFetch.mockRejectedValueOnce(
      new SafeFetchError("upstream", "not found", 404),
    );
    const response = await POST(
      createRequest({ url: "https://example.com/missing" }),
    );
    expect(response.status).toBe(404);
    const data = await response.json();
    expect(data.error).toContain("404");
  });

  it("extracts plain text content", async () => {
    mockedFetch.mockResolvedValueOnce({
      url: "https://example.com/readme.txt",
      status: 200,
      contentType: "text/plain",
      text: "Simple plain text content.",
    });
    const response = await POST(
      createRequest({ url: "https://example.com/readme.txt" }),
    );
    const data = await response.json();
    expect(response.status).toBe(200);
    expect(data.text).toContain("Simple plain text content");
  });

  it("returns 422 when a page has no readable text", async () => {
    mockedFetch.mockResolvedValueOnce({
      url: "https://example.com/empty",
      status: 200,
      contentType: "text/html",
      text: "<html><body><script>void 0</script></body></html>",
    });
    const response = await POST(
      createRequest({ url: "https://example.com/empty" }),
    );
    expect(response.status).toBe(422);
  });

  it("rejects an oversized request body before parsing it", async () => {
    const request = createRequest({ url: "https://example.com" });
    request.headers.set("content-length", "5000");
    const response = await POST(request);
    expect(response.status).toBe(413);
  });

  it("requires a JSON content type (CSRF preflight)", async () => {
    const response = await POST(
      createRequest({ url: "https://example.com" }, "text/plain"),
    );
    expect(response.status).toBe(415);
  });

  it("rejects a request whose CSRF header does not match the cookie", async () => {
    mockedFetch.mockResolvedValueOnce(htmlPage("Page", "Text"));
    const response = await POST(
      createRequest({ url: "https://example.com" }, "application/json", "wrong"),
    );
    expect(response.status).toBe(403);
    expect(mockedFetch).not.toHaveBeenCalled();
  });

  it("is disabled in production unless explicitly enabled", async () => {
    vi.stubEnv("NODE_ENV", "production");
    try {
      const response = await POST(createRequest({ url: "https://example.com" }));
      expect(response.status).toBe(404);
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it("rate limits after 30 requests from the same untrusted client key", async () => {
    mockedFetch.mockResolvedValue(htmlPage("Page", "Text"));
    for (let index = 0; index < 30; index += 1) {
      const response = await POST(createRequest({ url: "https://example.com" }));
      expect(response.status).toBe(200);
    }
    const limited = await POST(createRequest({ url: "https://example.com" }));
    expect(limited.status).toBe(429);
    expect(limited.headers.get("Retry-After")).toBeTruthy();
  });
});
