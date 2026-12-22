import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getCurrentUser: vi.fn(),
  createSupabaseServiceRoleClient: vi.fn(),
  createSignedUploadUrl: vi.fn(),
}));

vi.mock("@/lib/auth/session", () => ({
  getCurrentUser: mocks.getCurrentUser,
}));

vi.mock("@/lib/database/hosted/server", () => ({
  createSupabaseServiceRoleClient: mocks.createSupabaseServiceRoleClient,
}));

import { CSRF_COOKIE, CSRF_HEADER } from "@/lib/security/constants";
import { PAID_MAX_UPLOAD_BYTES } from "@/lib/storage/uploads";

import { POST, __resetUploadSignRouteForTests } from "./route";

const CSRF = "test-csrf-token";

const HOSTED_USER = {
  id: "user-1",
  email: "u@example.com",
  name: "U",
  isDemo: false,
};

const VALID_BODY = {
  fileName: "My Notes.pdf",
  mimeType: "application/pdf",
  sizeBytes: 1024,
};

type AdminOptions = {
  subscriptions?: Array<{ plan: string; status: string }>;
  queryError?: boolean;
  storageMissing?: boolean;
};

function mockAdmin(options: AdminOptions = {}) {
  const subscriptions = options.subscriptions ?? [
    { plan: "pro", status: "active" },
  ];
  return {
    from(table: string) {
      if (table === "subscriptions") {
        return {
          select: () => ({
            eq: async () =>
              options.queryError
                ? { data: null, error: { message: "secret query detail" } }
                : { data: subscriptions, error: null },
          }),
        };
      }
      return {};
    },
    storage: options.storageMissing
      ? undefined
      : {
          from: (bucket: string) => {
            if (bucket !== "user-media") throw new Error("wrong bucket");
            return { createSignedUploadUrl: mocks.createSignedUploadUrl };
          },
        },
  };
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
  return new Request("http://localhost/api/uploads/sign", {
    method: "POST",
    headers,
    body: options.rawBody ?? JSON.stringify(body),
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  __resetUploadSignRouteForTests();
  mocks.getCurrentUser.mockResolvedValue(HOSTED_USER);
  mocks.createSupabaseServiceRoleClient.mockReturnValue(mockAdmin());
  mocks.createSignedUploadUrl.mockResolvedValue({
    data: {
      signedUrl: "https://storage.test/upload/signed",
      token: "upload-token",
      path: "ignored",
    },
    error: null,
  });
});

describe("POST /api/uploads/sign", () => {
  it("requires CSRF, hosted auth and a non-demo user", async () => {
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

  it("validates JSON content type and body strictly", async () => {
    const wrongType = await POST(
      makeRequest("not json", { contentType: "text/plain" }),
    );
    expect(wrongType.status).toBe(415);
    expect((await wrongType.json()).error.code).toBe("invalid_content_type");

    const invalidJson = await POST(
      makeRequest({}, { rawBody: "not-json" }),
    );
    expect(invalidJson.status).toBe(400);
    expect((await invalidJson.json()).error.code).toBe("invalid_request");

    const invalidBodies: unknown[] = [
      { ...VALID_BODY, mimeType: "image/svg+xml" },
      { ...VALID_BODY, mimeType: "text/html" },
      { ...VALID_BODY, sizeBytes: 0 },
      { ...VALID_BODY, sizeBytes: PAID_MAX_UPLOAD_BYTES + 1 },
      { ...VALID_BODY, extra: true },
    ];
    for (const body of invalidBodies) {
      const response = await POST(makeRequest(body));
      expect(response.status).toBe(400);
      expect((await response.json()).error.code).toBe("invalid_request");
    }
    expect(mocks.createSupabaseServiceRoleClient).not.toHaveBeenCalled();
    expect(mocks.createSignedUploadUrl).not.toHaveBeenCalled();
  });

  it("returns 503 when service-role or storage is unavailable", async () => {
    mocks.createSupabaseServiceRoleClient.mockReturnValueOnce(null);
    const noAdmin = await POST(makeRequest(VALID_BODY));
    expect(noAdmin.status).toBe(503);
    expect((await noAdmin.json()).error.code).toBe("uploads_not_configured");

    mocks.createSupabaseServiceRoleClient.mockReturnValueOnce(
      mockAdmin({ storageMissing: true }),
    );
    const noStorage = await POST(makeRequest(VALID_BODY));
    expect(noStorage.status).toBe(503);
    expect((await noStorage.json()).error.code).toBe("uploads_not_configured");
  });

  it("blocks free and inactive subscriptions with upgrade_required", async () => {
    for (const subscriptions of [
      [],
      [{ plan: "free", status: "active" }],
      [{ plan: "pro", status: "canceled" }],
    ]) {
      mocks.createSupabaseServiceRoleClient.mockReturnValueOnce(
        mockAdmin({ subscriptions }),
      );
      const response = await POST(makeRequest(VALID_BODY));
      expect(response.status).toBe(403);
      const data = await response.json();
      expect(data.error.code).toBe("upgrade_required");
      expect(data.error.message).toContain("on your device");
      expect(data.error.message).toContain("not stored in the cloud");
    }
    expect(mocks.createSignedUploadUrl).not.toHaveBeenCalled();
  });

  it("issues a scoped signed upload URL for an active Pro user", async () => {
    const response = await POST(makeRequest(VALID_BODY));
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");

    const data = await response.json();
    expect(Object.keys(data).sort()).toEqual(
      ["assetId", "maxBytes", "mimeType", "path", "signedUrl", "token"].sort(),
    );
    expect(data.mimeType).toBe("application/pdf");
    expect(data.maxBytes).toBe(PAID_MAX_UPLOAD_BYTES);
    expect(data.token).toBe("upload-token");
    expect(data.signedUrl).toBe("https://storage.test/upload/signed");
    expect(data.path).toBe(`user-1/${data.assetId}/My-Notes.pdf`);
    expect(data.assetId).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/,
    );
    expect(mocks.createSignedUploadUrl).toHaveBeenCalledWith(data.path);
  });

  it("maps plan lookup and storage failures to generic errors", async () => {
    mocks.createSupabaseServiceRoleClient.mockReturnValueOnce(
      mockAdmin({ queryError: true }),
    );
    const queryFail = await POST(makeRequest(VALID_BODY));
    expect(queryFail.status).toBe(500);
    const queryData = await queryFail.json();
    expect(queryData.error.code).toBe("internal_error");
    expect(JSON.stringify(queryData)).not.toContain("secret query detail");

    mocks.createSignedUploadUrl.mockResolvedValueOnce({
      data: null,
      error: { message: "raw storage secret" },
    });
    const storageFail = await POST(makeRequest(VALID_BODY));
    expect(storageFail.status).toBe(500);
    const storageData = await storageFail.json();
    expect(storageData.error.code).toBe("upload_failed");
    expect(JSON.stringify(storageData)).not.toContain("raw storage secret");
  });

  it("rate limits per user with Retry-After", async () => {
    for (let index = 0; index < 10; index += 1) {
      const ok = await POST(makeRequest(VALID_BODY));
      expect(ok.status).toBe(200);
    }
    const limited = await POST(makeRequest(VALID_BODY));
    expect(limited.status).toBe(429);
    expect(limited.headers.get("retry-after")).toBe("60");
    expect((await limited.json()).error.code).toBe("rate_limit");
  });
});
