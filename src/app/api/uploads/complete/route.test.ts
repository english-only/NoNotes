import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getCurrentUser: vi.fn(),
  createSupabaseServiceRoleClient: vi.fn(),
  download: vi.fn(),
  remove: vi.fn(),
}));

vi.mock("@/lib/auth/session", () => ({
  getCurrentUser: mocks.getCurrentUser,
}));

vi.mock("@/lib/database/hosted/server", () => ({
  createSupabaseServiceRoleClient: mocks.createSupabaseServiceRoleClient,
}));

import { CSRF_COOKIE, CSRF_HEADER } from "@/lib/security/constants";
import { PAID_MAX_UPLOAD_BYTES } from "@/lib/storage/uploads";

import { POST } from "./route";

const CSRF = "test-csrf-token";

const HOSTED_USER = {
  id: "user-1",
  email: "u@example.com",
  name: "U",
  isDemo: false,
};

const VALID_BODY = {
  assetId: "asset-1",
  path: "user-1/asset-1/My-Notes.pdf",
  fileName: "My Notes.pdf",
  mimeType: "application/pdf",
  sizeBytes: 2048,
  width: 800,
  height: 600,
  sha256: "A".repeat(64),
};

const PDF_BYTES = new TextEncoder().encode("%PDF-1.7\n1 0 obj\nendobj\n");
const PNG_BYTES = new Uint8Array([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
]);
const HTML_BYTES = new TextEncoder().encode("<html><script>alert(1)</script></html>");

function blob(data: Uint8Array): Blob {
  return new Blob([Uint8Array.from(data)]);
}

type AdminOptions = { insertError?: boolean; storageMissing?: boolean };

function mockAdmin(options: AdminOptions = {}) {
  const inserted: Record<string, unknown>[] = [];
  const admin = {
    storage: options.storageMissing
      ? undefined
      : {
          from: (bucket: string) => {
            if (bucket !== "user-media") throw new Error("wrong bucket");
            return { download: mocks.download, remove: mocks.remove };
          },
        },
    from(table: string) {
      if (table === "media_assets") {
        return {
          insert: async (row: Record<string, unknown>) => {
            inserted.push(row);
            return options.insertError
              ? { error: { message: "secret insert detail" } }
              : { error: null };
          },
        };
      }
      return {};
    },
  };
  return { admin, inserted };
}

function makeRequest(
  body: unknown,
  options: {
    csrf?: boolean;
    contentType?: string | null;
    rawBody?: string;
  } = {},
): Request {
  const headers: Record<string, string> = {};
  if (options.contentType !== null) {
    headers["Content-Type"] = options.contentType ?? "application/json";
  }
  if (options.csrf !== false) {
    headers.Cookie = `${CSRF_COOKIE}=${CSRF}`;
    headers[CSRF_HEADER] = CSRF;
  }
  return new Request("http://localhost/api/uploads/complete", {
    method: "POST",
    headers,
    body: options.rawBody ?? JSON.stringify(body),
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.getCurrentUser.mockResolvedValue(HOSTED_USER);
  const { admin } = mockAdmin();
  mocks.createSupabaseServiceRoleClient.mockReturnValue(admin);
  mocks.download.mockResolvedValue({
    data: blob(PDF_BYTES),
    error: null,
  });
  mocks.remove.mockResolvedValue({ data: [], error: null });
});

describe("POST /api/uploads/complete", () => {
  it("requires CSRF and a signed-in hosted user", async () => {
    const noCsrf = await POST(makeRequest(VALID_BODY, { csrf: false }));
    expect(noCsrf.status).toBe(403);
    expect((await noCsrf.json()).error.code).toBe("csrf_failed");

    mocks.getCurrentUser.mockResolvedValueOnce(null);
    const unauth = await POST(makeRequest(VALID_BODY));
    expect(unauth.status).toBe(401);
    expect((await unauth.json()).error.code).toBe("unauthenticated");

    mocks.getCurrentUser.mockResolvedValueOnce({
      id: "demo-user",
      email: null,
      name: "Demo",
      isDemo: true,
    });
    const demo = await POST(makeRequest(VALID_BODY));
    expect(demo.status).toBe(403);
    expect(await demo.json()).toEqual({
      error: {
        code: "demo_mode",
        message: "Hosted sign-in is required before uploading files.",
      },
    });
    expect(mocks.createSupabaseServiceRoleClient).not.toHaveBeenCalled();
  });

  it("validates content type and the strict completion body", async () => {
    const wrongType = await POST(
      makeRequest("x", { contentType: "text/plain" }),
    );
    expect(wrongType.status).toBe(415);

    const badJson = await POST(makeRequest({}, { rawBody: "{" }));
    expect(badJson.status).toBe(400);
    expect((await badJson.json()).error.code).toBe("invalid_request");

    const invalidBodies: unknown[] = [
      { ...VALID_BODY, userId: "forged" },
      { ...VALID_BODY, mimeType: "text/html" },
      { ...VALID_BODY, mimeType: "image/svg+xml" },
      { ...VALID_BODY, sizeBytes: 0 },
      { ...VALID_BODY, sizeBytes: PAID_MAX_UPLOAD_BYTES + 1 },
      { ...VALID_BODY, sha256: "not-hex" },
      { ...VALID_BODY, width: 0 },
      { ...VALID_BODY, path: "" },
    ];
    for (const body of invalidBodies) {
      const response = await POST(makeRequest(body));
      expect(response.status).toBe(400);
      expect((await response.json()).error.code).toBe("invalid_request");
    }
    expect(mocks.download).not.toHaveBeenCalled();
  });

  it("returns 503 when service-role or storage is unavailable", async () => {
    mocks.createSupabaseServiceRoleClient.mockReturnValueOnce(null);
    const noAdmin = await POST(makeRequest(VALID_BODY));
    expect(noAdmin.status).toBe(503);
    expect((await noAdmin.json()).error.code).toBe("uploads_not_configured");

    const { admin } = mockAdmin({ storageMissing: true });
    mocks.createSupabaseServiceRoleClient.mockReturnValueOnce(admin);
    const noStorage = await POST(makeRequest(VALID_BODY));
    expect(noStorage.status).toBe(503);
    expect((await noStorage.json()).error.code).toBe("uploads_not_configured");
  });

  it("rejects foreign or mismatched paths with 403", async () => {
    const cases = [
      { ...VALID_BODY, path: "other-user/asset-1/My-Notes.pdf" },
      { ...VALID_BODY, path: "user-1/other-asset/My-Notes.pdf" },
      { ...VALID_BODY, path: "user-1/asset-1/My Notes.pdf" },
      { ...VALID_BODY, path: "user-1/asset-1/Other.pdf" },
      { ...VALID_BODY, path: "user-1/asset-1/../My-Notes.pdf" },
      { ...VALID_BODY, assetId: "asset/1" },
    ];
    for (const body of cases) {
      const response = await POST(makeRequest(body));
      expect(response.status).toBe(403);
      expect((await response.json()).error.code).toBe("forbidden");
    }
    expect(mocks.download).not.toHaveBeenCalled();
  });

  it("requires the uploaded object to exist in the private bucket", async () => {
    mocks.download.mockResolvedValueOnce({
      data: null,
      error: { statusCode: 404, message: "Object not found" },
    });
    const missing = await POST(makeRequest(VALID_BODY));
    expect(missing.status).toBe(404);
    expect((await missing.json()).error.code).toBe("upload_not_found");

    mocks.download.mockResolvedValueOnce({ data: null, error: null });
    const emptyResponse = await POST(makeRequest(VALID_BODY));
    expect(emptyResponse.status).toBe(404);
  });

  it("records the media asset with the actual downloaded byte length and returns 201", async () => {
    const { admin, inserted } = mockAdmin();
    mocks.createSupabaseServiceRoleClient.mockReturnValue(admin);

    const response = await POST(makeRequest(VALID_BODY));
    expect(response.status).toBe(201);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.json()).toEqual({
      asset: {
        id: "asset-1",
        storagePath: "user-1/asset-1/My-Notes.pdf",
        mimeType: "application/pdf",
        sizeBytes: PDF_BYTES.byteLength,
      },
    });
    expect(mocks.download).toHaveBeenCalledWith("user-1/asset-1/My-Notes.pdf");
    expect(mocks.remove).not.toHaveBeenCalled();
    expect(inserted).toEqual([
      {
        id: "asset-1",
        user_id: "user-1",
        storage_path: "user-1/asset-1/My-Notes.pdf",
        mime_type: "application/pdf",
        size_bytes: PDF_BYTES.byteLength,
        metadata: { original_name: "My Notes.pdf" },
        width: 800,
        height: 600,
        sha256: "a".repeat(64),
      },
    ]);
  });

  it("omits optional metadata columns when not provided", async () => {
    const { admin, inserted } = mockAdmin();
    mocks.createSupabaseServiceRoleClient.mockReturnValue(admin);
    mocks.download.mockResolvedValueOnce({
      data: blob(PNG_BYTES),
      error: null,
    });
    const response = await POST(
      makeRequest({
        assetId: "asset-2",
        path: "user-1/asset-2/notes.png",
        fileName: "notes.png",
        mimeType: "image/png",
        sizeBytes: 512,
      }),
    );
    expect(response.status).toBe(201);
    expect(inserted).toEqual([
      {
        id: "asset-2",
        user_id: "user-1",
        storage_path: "user-1/asset-2/notes.png",
        mime_type: "image/png",
        size_bytes: PNG_BYTES.byteLength,
        metadata: { original_name: "notes.png" },
      },
    ]);
  });

  it("rejects corrupt or spoofed MIME bytes, removes the object and never inserts", async () => {
    const { admin, inserted } = mockAdmin();
    mocks.createSupabaseServiceRoleClient.mockReturnValue(admin);

    mocks.download.mockResolvedValueOnce({
      data: blob(HTML_BYTES),
      error: null,
    });
    const corrupt = await POST(makeRequest(VALID_BODY));
    expect(corrupt.status).toBe(400);
    expect((await corrupt.json()).error.code).toBe("mime_mismatch");
    expect(mocks.remove).toHaveBeenCalledWith(["user-1/asset-1/My-Notes.pdf"]);
    expect(inserted).toHaveLength(0);

    mocks.remove.mockClear();
    const pngBody = {
      assetId: "asset-3",
      path: "user-1/asset-3/photo.png",
      fileName: "photo.png",
      mimeType: "image/png",
      sizeBytes: 1024,
    };
    mocks.download.mockResolvedValueOnce({
      data: blob(PDF_BYTES),
      error: null,
    });
    const mismatch = await POST(makeRequest(pngBody));
    expect(mismatch.status).toBe(400);
    expect((await mismatch.json()).error.code).toBe("mime_mismatch");
    expect(mocks.remove).toHaveBeenCalledWith(["user-1/asset-3/photo.png"]);
    expect(inserted).toHaveLength(0);

    mocks.remove.mockClear();
    mocks.download.mockResolvedValueOnce({
      data: blob(new Uint8Array()),
      error: null,
    });
    const empty = await POST(makeRequest(VALID_BODY));
    expect(empty.status).toBe(400);
    expect((await empty.json()).error.code).toBe("mime_mismatch");
    expect(mocks.remove).toHaveBeenCalledWith(["user-1/asset-1/My-Notes.pdf"]);
    expect(inserted).toHaveLength(0);
  });

  it("rejects an oversized downloaded object, removes it and never inserts", async () => {
    const { admin, inserted } = mockAdmin();
    mocks.createSupabaseServiceRoleClient.mockReturnValue(admin);
    mocks.download.mockResolvedValueOnce({
      data: {
        size: PAID_MAX_UPLOAD_BYTES + 1,
        arrayBuffer: async () => new ArrayBuffer(0),
      },
      error: null,
    });
    const response = await POST(makeRequest(VALID_BODY));
    expect(response.status).toBe(400);
    expect((await response.json()).error.code).toBe("file_too_large");
    expect(mocks.remove).toHaveBeenCalledWith(["user-1/asset-1/My-Notes.pdf"]);
    expect(inserted).toHaveLength(0);
  });

  it("returns generic 500 errors without leaking storage or insert details", async () => {
    mocks.download.mockResolvedValueOnce({
      data: null,
      error: { message: "raw download secret" },
    });
    const downloadFail = await POST(makeRequest(VALID_BODY));
    expect(downloadFail.status).toBe(500);
    const downloadData = await downloadFail.json();
    expect(downloadData.error.code).toBe("internal_error");
    expect(JSON.stringify(downloadData)).not.toContain("raw download secret");
    expect(mocks.remove).not.toHaveBeenCalled();

    const { admin } = mockAdmin({ insertError: true });
    mocks.createSupabaseServiceRoleClient.mockReturnValue(admin);
    const insertFail = await POST(makeRequest(VALID_BODY));
    expect(insertFail.status).toBe(500);
    const insertData = await insertFail.json();
    expect(insertData.error.code).toBe("internal_error");
    expect(JSON.stringify(insertData)).not.toContain("secret insert detail");
  });
});
