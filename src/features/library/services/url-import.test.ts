// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { CSRF_COOKIE, CSRF_HEADER } from "@/lib/security/constants";
import { importFromUrl, URL_DISCLOSURE } from "./url-import";

const fetchMock = vi.fn();

function setCookie(value: string | null) {
  document.cookie = `${CSRF_COOKIE}=; Max-Age=0; path=/`;
  if (value !== null) document.cookie = `${CSRF_COOKIE}=${value}; path=/`;
}

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
  fetchMock.mockReset();
  setCookie("token-123");
});

afterEach(() => {
  vi.unstubAllGlobals();
  setCookie(null);
});

describe("importFromUrl", () => {
  it("posts the URL with the CSRF header and returns the text", async () => {
    fetchMock.mockResolvedValue(
      new Response(
        JSON.stringify({ text: "Extracted body", title: " A page ", url: "https://example.com/page" }),
        { status: 200 },
      ),
    );

    const result = await importFromUrl(" https://example.com/page ");
    expect(result).toEqual({
      text: "Extracted body",
      title: "A page",
      url: "https://example.com/page",
    });
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("/api/extract-url");
    expect((init.headers as Record<string, string>)[CSRF_HEADER]).toBe("token-123");
    expect(JSON.parse(String(init.body))).toEqual({ url: "https://example.com/page" });
    expect(URL_DISCLOSURE).toContain("sees the request and your IP address");
  });

  it("falls back to the hostname when the page has no title", async () => {
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ text: "Body" }), { status: 200 }),
    );
    const result = await importFromUrl("https://example.com/x");
    expect(result.title).toBe("example.com");
    expect(result.url).toBe("https://example.com/x");
  });

  it("rejects an empty, malformed or non-http URL before any request", async () => {
    await expect(importFromUrl("  ")).rejects.toThrow(/paste a url/i);
    await expect(importFromUrl("example.com")).rejects.toThrow(/not a full url/i);
    await expect(importFromUrl("ftp://example.com/file")).rejects.toThrow(
      /only http and https/i,
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("refuses when the CSRF token is missing", async () => {
    setCookie(null);
    await expect(importFromUrl("https://example.com")).rejects.toThrow(
      /security token is missing/i,
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("shows the route's own error sentence", async () => {
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ error: "That page is on a private network." }), {
        status: 400,
      }),
    );
    await expect(importFromUrl("https://example.com")).rejects.toThrow(
      "That page is on a private network.",
    );
  });

  it("handles a non-JSON error response, an empty page and a network failure", async () => {
    fetchMock.mockResolvedValue(new Response("not json", { status: 502 }));
    await expect(importFromUrl("https://example.com")).rejects.toThrow(/HTTP 502/);

    fetchMock.mockResolvedValue(new Response(JSON.stringify({ text: "   " }), { status: 200 }));
    await expect(importFromUrl("https://example.com")).rejects.toThrow(/no readable text/i);

    fetchMock.mockRejectedValue(new Error("offline"));
    await expect(importFromUrl("https://example.com")).rejects.toThrow(/could not reach/i);
  });

  it("reports cancellation as a cancelled import", async () => {
    fetchMock.mockRejectedValue(new DOMException("aborted", "AbortError"));
    await expect(importFromUrl("https://example.com")).rejects.toThrow(/cancelled/i);
  });
});
