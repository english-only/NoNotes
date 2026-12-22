// @vitest-environment jsdom
import "fake-indexeddb/auto";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { fixedClock } from "@/utils/clock";
import {
  HostedAuthRequiredError,
  __resetActiveBackendForTests,
  setActiveBackendForTests,
  setHostedRepositoryForTests,
} from "@/lib/database/active-backend";
import type { HostedRepositories } from "@/lib/database/hosted/repositories";
import { CSRF_HEADER } from "@/lib/security/constants";

import { deleteAllData } from "./repositories";
import { addBlob, getBlob, saveAiRawResponse } from "./repositories";

const T0 = 1_760_000_000_000;
const PNG = Uint8Array.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x01,
]);

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function setCsrfCookie(): void {
  document.cookie = "manan-csrf=test-csrf";
}

beforeEach(async () => {
  __resetActiveBackendForTests();
  setCsrfCookie();
  await deleteAllData();
});

afterEach(async () => {
  __resetActiveBackendForTests();
  vi.unstubAllGlobals();
  await deleteAllData();
});

describe("repository facade hosted blob and AI raw wrappers", () => {
  it("uses hosted upload/download for addBlob and getBlob when a hosted backend is active", async () => {
    setHostedRepositoryForTests({} as unknown as HostedRepositories);
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        jsonResponse({
          assetId: "asset-1",
          path: "user-1/asset-1/note-image.png",
          signedUrl: "https://storage.test/put",
        }),
      )
      .mockResolvedValueOnce(new Response(null, { status: 200 }))
      .mockResolvedValueOnce(
        jsonResponse(
          {
            asset: {
              id: "asset-1",
              storagePath: "user-1/asset-1/note-image.png",
              mimeType: "image/png",
              sizeBytes: PNG.byteLength,
            },
          },
          201,
        ),
      );
    vi.stubGlobal("fetch", fetchMock);

    const blob = new Blob([PNG], { type: "image/png" });
    const row = await addBlob(
      { blob, mime: "image/png", width: 12, height: 8 },
      fixedClock(T0),
    );
    expect(row.id).toBe("asset-1");
    expect(row.mime).toBe("image/png");
    expect(row.byteSize).toBe(PNG.byteLength);
    expect(row.width).toBe(12);
    expect(row.height).toBe(8);
    expect(row.createdAt).toBe(T0);
    expect(row.data).toBeInstanceOf(ArrayBuffer);
    expect(new Uint8Array(row.data!)).toEqual(PNG);
    expect(fetchMock.mock.calls[0][0]).toBe("/api/uploads/sign");
    expect(
      (fetchMock.mock.calls[0][1]?.headers as Record<string, string>)[
        CSRF_HEADER
      ],
    ).toBe("test-csrf");

    const downloadFetch = vi.fn<typeof fetch>().mockResolvedValueOnce(
      new Response(PNG, {
        status: 200,
        headers: {
          "Content-Type": "image/png",
          "X-Manan-Width": "12",
          "X-Manan-Height": "8",
          "X-Manan-Created-At": String(T0),
        },
      }),
    );
    vi.stubGlobal("fetch", downloadFetch);
    const stored = await getBlob("asset-1");
    expect(stored).toMatchObject({
      id: "asset-1",
      mime: "image/png",
      byteSize: PNG.byteLength,
      width: 12,
      height: 8,
      createdAt: T0,
    });
    expect(new Uint8Array(stored!.data!)).toEqual(PNG);

    vi.stubGlobal(
      "fetch",
      vi
        .fn<typeof fetch>()
        .mockResolvedValueOnce(
          jsonResponse({ error: { code: "not_found", message: "Missing." } }, 404),
        ),
    );
    await expect(getBlob("missing")).resolves.toBeNull();

    // Hosted writes never fall back to Dexie.
    const { getMananDatabase } = await import("./database");
    expect(await getMananDatabase().blobs.count()).toBe(0);
  });

  it("saves AI raw responses through /api/ai/raw with CSRF and maps errors", async () => {
    setActiveBackendForTests({
      kind: "hosted",
      repository: {} as unknown as HostedRepositories,
    });
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(jsonResponse({ id: "raw-1" }, 201));
    vi.stubGlobal("fetch", fetchMock);

    const id = await saveAiRawResponse(
      { kind: "marking", model: "gemini", text: "raw output" },
      fixedClock(T0),
    );
    expect(id).toBe("raw-1");
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("/api/ai/raw");
    expect(init).toMatchObject({ method: "POST", credentials: "same-origin" });
    expect((init?.headers as Record<string, string>)[CSRF_HEADER]).toBe(
      "test-csrf",
    );
    expect(JSON.parse(String(init?.body))).toEqual({
      kind: "marking",
      model: "gemini",
      text: "raw output",
    });

    vi.stubGlobal(
      "fetch",
      vi
        .fn<typeof fetch>()
        .mockResolvedValueOnce(
          jsonResponse(
            { error: { code: "rate_limit", message: "Slow down." } },
            429,
          ),
        ),
    );
    await expect(
      saveAiRawResponse({ kind: "tutor", model: "m", text: "secret output" }),
    ).rejects.toMatchObject({ code: "rate_limit", message: "Slow down." });

    vi.stubGlobal(
      "fetch",
      vi
        .fn<typeof fetch>()
        .mockResolvedValueOnce(new Response("secret raw body", { status: 500 })),
    );
    const error = await saveAiRawResponse({
      kind: "tutor",
      model: "m",
      text: "secret output",
    }).catch((cause: unknown) => cause);
    expect(error).toMatchObject({ code: "save_failed" });
    expect(String((error as Error).message)).not.toContain("secret raw body");
    expect(String((error as Error).message)).not.toContain("secret output");
  });

  it("throws HostedAuthRequiredError instead of using Dexie when hosted and signed out", async () => {
    setActiveBackendForTests({ kind: "unauthenticated" });
    const fetchMock = vi.fn<typeof fetch>();
    vi.stubGlobal("fetch", fetchMock);
    await expect(
      addBlob({ blob: new Blob([PNG]), mime: "image/png" }, fixedClock(T0)),
    ).rejects.toBeInstanceOf(HostedAuthRequiredError);
    await expect(getBlob("asset-1")).rejects.toBeInstanceOf(
      HostedAuthRequiredError,
    );
    await expect(
      saveAiRawResponse({ kind: "marking", model: "m", text: "t" }),
    ).rejects.toBeInstanceOf(HostedAuthRequiredError);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rejects non-image blobs before any hosted network call", async () => {
    setHostedRepositoryForTests({} as unknown as HostedRepositories);
    const fetchMock = vi.fn<typeof fetch>();
    vi.stubGlobal("fetch", fetchMock);
    await expect(
      addBlob({ blob: new Blob(["hello"]), mime: "text/plain" }, fixedClock(T0)),
    ).rejects.toMatchObject({ code: "invalid_input" });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
