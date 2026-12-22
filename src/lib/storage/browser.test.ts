import { describe, expect, it, vi } from "vitest";

import { CSRF_COOKIE, CSRF_HEADER } from "@/lib/security/constants";
import {
  downloadHostedMedia,
  HostedUploadError,
  HOSTED_MEDIA_MAX_BYTES,
  readCsrfCookie,
  uploadHostedMedia,
} from "./browser";

const CSRF = "csrf-token-1";
const fakeDocument = { cookie: `other=1; ${CSRF_COOKIE}=${encodeURIComponent(CSRF)}` };

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function bytes(...values: number[]): Uint8Array {
  return new Uint8Array(values);
}

describe("readCsrfCookie", () => {
  it("reads and decodes the double-submit cookie", () => {
    expect(readCsrfCookie(fakeDocument)).toBe(CSRF);
    expect(readCsrfCookie({ cookie: "other=1" })).toBeNull();
    expect(readCsrfCookie(null)).toBeNull();
  });
});

describe("uploadHostedMedia", () => {
  it("signs, uploads the bytes and completes the media asset", async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        jsonResponse({
          assetId: "asset-1",
          path: "user-1/asset-1/pic.png",
          signedUrl: "https://storage.test/signed-put",
          mimeType: "image/png",
          maxBytes: HOSTED_MEDIA_MAX_BYTES,
        }),
      )
      .mockResolvedValueOnce(new Response(null, { status: 200 }))
      .mockResolvedValueOnce(
        jsonResponse(
          {
            asset: {
              id: "asset-1",
              storagePath: "user-1/asset-1/pic.png",
              mimeType: "image/png",
              sizeBytes: 4,
            },
          },
          201,
        ),
      );

    const result = await uploadHostedMedia(
      {
        bytes: bytes(1, 2, 3, 4),
        mimeType: "image/png",
        fileName: "pic.png",
        width: 640,
        height: 480,
      },
      { fetch: fetchMock, document: fakeDocument },
    );

    expect(result).toEqual({
      assetId: "asset-1",
      storagePath: "user-1/asset-1/pic.png",
      mimeType: "image/png",
      sizeBytes: 4,
      width: 640,
      height: 480,
    });
    expect(fetchMock).toHaveBeenCalledTimes(3);

    const [signUrl, signInit] = fetchMock.mock.calls[0];
    expect(signUrl).toBe("/api/uploads/sign");
    expect(signInit).toMatchObject({
      method: "POST",
      credentials: "same-origin",
    });
    expect((signInit?.headers as Record<string, string>)[CSRF_HEADER]).toBe(CSRF);
    expect(JSON.parse(String(signInit?.body))).toEqual({
      fileName: "pic.png",
      mimeType: "image/png",
      sizeBytes: 4,
    });

    const [putUrl, putInit] = fetchMock.mock.calls[1];
    expect(putUrl).toBe("https://storage.test/signed-put");
    expect(putInit).toMatchObject({ method: "PUT" });
    expect((putInit?.headers as Record<string, string>)["Content-Type"]).toBe(
      "image/png",
    );

    const [completeUrl, completeInit] = fetchMock.mock.calls[2];
    expect(completeUrl).toBe("/api/uploads/complete");
    expect((completeInit?.headers as Record<string, string>)[CSRF_HEADER]).toBe(
      CSRF,
    );
    expect(JSON.parse(String(completeInit?.body))).toEqual({
      assetId: "asset-1",
      path: "user-1/asset-1/pic.png",
      fileName: "pic.png",
      mimeType: "image/png",
      sizeBytes: 4,
      width: 640,
      height: 480,
    });
  });

  it("omits optional dimensions and derives a default file name", async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        jsonResponse({
          assetId: "asset-2",
          path: "user-1/asset-2/note-image.jpg",
          signedUrl: "https://storage.test/signed",
        }),
      )
      .mockResolvedValueOnce(new Response(null, { status: 200 }))
      .mockResolvedValueOnce(
        jsonResponse(
          {
            asset: {
              id: "asset-2",
              storagePath: "user-1/asset-2/note-image.jpg",
              mimeType: "image/jpeg",
              sizeBytes: 2,
            },
          },
          201,
        ),
      );
    const result = await uploadHostedMedia(
      { bytes: new Uint8Array([9, 8]).buffer, mimeType: "image/jpeg" },
      { fetch: fetchMock, document: fakeDocument },
    );
    expect(result).toEqual({
      assetId: "asset-2",
      storagePath: "user-1/asset-2/note-image.jpg",
      mimeType: "image/jpeg",
      sizeBytes: 2,
    });
    expect(JSON.parse(String(fetchMock.mock.calls[0][1]?.body)).fileName).toBe(
      "note-image.jpg",
    );
    expect(JSON.parse(String(fetchMock.mock.calls[2][1]?.body))).toEqual({
      assetId: "asset-2",
      path: "user-1/asset-2/note-image.jpg",
      fileName: "note-image.jpg",
      mimeType: "image/jpeg",
      sizeBytes: 2,
    });
  });

  it("validates bytes, size, MIME type and CSRF before any network call", async () => {
    const fetchMock = vi.fn<typeof fetch>();
    await expect(
      uploadHostedMedia(
        { bytes: new Uint8Array(), mimeType: "image/png" },
        { fetch: fetchMock, document: fakeDocument },
      ),
    ).rejects.toMatchObject({ code: "invalid_input" });
    await expect(
      uploadHostedMedia(
        {
          bytes: new Uint8Array(HOSTED_MEDIA_MAX_BYTES + 1),
          mimeType: "image/png",
        },
        { fetch: fetchMock, document: fakeDocument },
      ),
    ).rejects.toMatchObject({ code: "invalid_input" });
    await expect(
      uploadHostedMedia(
        { bytes: bytes(1), mimeType: "image/svg+xml" as "image/png" },
        { fetch: fetchMock, document: fakeDocument },
      ),
    ).rejects.toMatchObject({ code: "invalid_input" });
    await expect(
      uploadHostedMedia(
        { bytes: bytes(1), mimeType: "image/png" },
        { fetch: fetchMock, document: { cookie: "" } },
      ),
    ).rejects.toMatchObject({ code: "csrf" });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("maps server sign errors to typed codes without leaking raw details", async () => {
    const cases: Array<{
      status: number;
      body: unknown;
      code: string;
    }> = [
      {
        status: 403,
        body: {
          error: {
            code: "csrf_failed",
            message: "The page security token is missing or invalid.",
          },
        },
        code: "csrf",
      },
      {
        status: 401,
        body: { error: { code: "unauthenticated", message: "Sign in first." } },
        code: "auth",
      },
      {
        status: 403,
        body: { error: { code: "upgrade_required", message: "Cloud uploads are on Pro." } },
        code: "upgrade_required",
      },
      {
        status: 429,
        body: { error: { code: "rate_limit", message: "Slow down." } },
        code: "rate_limit",
      },
      {
        status: 500,
        body: { error: { code: "upload_failed", message: "Could not prepare the upload." } },
        code: "upload_failed",
      },
    ];
    for (const item of cases) {
      const fetchMock = vi
        .fn<typeof fetch>()
        .mockResolvedValueOnce(jsonResponse(item.body, item.status));
      const error = await uploadHostedMedia(
        { bytes: bytes(1), mimeType: "image/png" },
        { fetch: fetchMock, document: fakeDocument },
      ).catch((cause: unknown) => cause);
      expect(error).toBeInstanceOf(HostedUploadError);
      expect(error).toMatchObject({ code: item.code, status: item.status });
    }
  });

  it("maps a failed PUT or incomplete receipt to upload_failed", async () => {
    const putFail = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        jsonResponse({
          assetId: "a",
          path: "user-1/a/p.png",
          signedUrl: "https://storage.test/signed",
        }),
      )
      .mockResolvedValueOnce(new Response("nope", { status: 500 }));
    await expect(
      uploadHostedMedia(
        { bytes: bytes(1), mimeType: "image/png" },
        { fetch: putFail, document: fakeDocument },
      ),
    ).rejects.toMatchObject({ code: "upload_failed" });

    const incomplete = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        jsonResponse({
          assetId: "a",
          path: "user-1/a/p.png",
          signedUrl: "https://storage.test/signed",
        }),
      )
      .mockResolvedValueOnce(new Response(null, { status: 200 }))
      .mockResolvedValueOnce(jsonResponse({ asset: { id: "a" } }, 201));
    await expect(
      uploadHostedMedia(
        { bytes: bytes(1), mimeType: "image/png" },
        { fetch: incomplete, document: fakeDocument },
      ),
    ).rejects.toMatchObject({ code: "upload_failed" });
  });
});

describe("downloadHostedMedia", () => {
  it("returns null for a missing asset and bytes + headers for a hit", async () => {
    const missingFetch = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        jsonResponse({ error: { code: "not_found", message: "Missing." } }, 404),
      );
    await expect(
      downloadHostedMedia("asset-missing", { fetch: missingFetch }),
    ).resolves.toBeNull();

    const fetchMock = vi.fn<typeof fetch>().mockResolvedValueOnce(
      new Response(Uint8Array.from([1, 2, 3]), {
        status: 200,
        headers: {
          "Content-Type": "image/png",
          "X-Manan-Width": "640",
          "X-Manan-Height": "480",
          "X-Manan-Created-At": "1760000000000",
        },
      }),
    );
    const download = await downloadHostedMedia("asset-1", {
      fetch: fetchMock,
    });
    expect(download).not.toBeNull();
    expect(download?.bytes).toEqual(Uint8Array.from([1, 2, 3]));
    expect(download?.mimeType).toBe("image/png");
    expect(download?.width).toBe(640);
    expect(download?.height).toBe(480);
    expect(download?.createdAt).toBe(1_760_000_000_000);
    expect(fetchMock.mock.calls[0][0]).toBe(
      "/api/uploads/download?assetId=asset-1",
    );
    expect(fetchMock.mock.calls[0][1]).toMatchObject({
      method: "GET",
      credentials: "same-origin",
    });
  });

  it("maps errors and validates the asset id", async () => {
    await expect(downloadHostedMedia("  ")).rejects.toMatchObject({
      code: "invalid_input",
    });
    const authFail = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        jsonResponse({ error: { code: "unauthenticated", message: "Sign in." } }, 401),
      );
    await expect(
      downloadHostedMedia("asset-1", { fetch: authFail }),
    ).rejects.toMatchObject({ code: "auth" });
  });
});
