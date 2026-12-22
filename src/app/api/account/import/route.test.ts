import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getCurrentUser: vi.fn(),
  createSupabaseServiceRoleClient: vi.fn(),
  importHostedAccountData: vi.fn(),
}));

vi.mock("@/lib/auth/session", () => ({
  getCurrentUser: mocks.getCurrentUser,
}));

vi.mock("@/lib/database/hosted/server", () => ({
  createSupabaseServiceRoleClient: mocks.createSupabaseServiceRoleClient,
}));

vi.mock("@/lib/auth/account-import", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/auth/account-import")>();
  return {
    ...actual,
    importHostedAccountData: mocks.importHostedAccountData,
  };
});

import { CSRF_COOKIE, CSRF_HEADER } from "@/lib/security/constants";
import { AccountImportError } from "@/lib/auth/account-import";

import { POST, MAX_IMPORT_BODY_BYTES } from "./route";

const CSRF = "test-csrf-token";
const HOSTED_USER = {
  id: "user-1",
  email: "u@example.com",
  name: "U",
  isDemo: false,
};
const VALID_PAYLOAD = {
  format: "manan-export/v2",
  exportedAt: "2026-01-01T00:00:00.000Z",
  user: { id: "user-1", email: null, name: null },
  data: { notes: [{ id: "note-1", title: "Note" }] },
  media: [],
};

function makeRequest(
  body: unknown,
  options: {
    csrf?: boolean;
    contentType?: string | null;
    rawBody?: string;
    headers?: Record<string, string>;
  } = {},
): Request {
  const headers: Record<string, string> = { ...(options.headers ?? {}) };
  if (options.contentType !== null) {
    headers["Content-Type"] = options.contentType ?? "application/json";
  }
  if (options.csrf !== false) {
    headers.Cookie = `${CSRF_COOKIE}=${CSRF}`;
    headers[CSRF_HEADER] = CSRF;
  }
  return new Request("http://localhost/api/account/import", {
    method: "POST",
    headers,
    body: options.rawBody ?? JSON.stringify(body),
  });
}

function configureSupabase() {
  process.env.NEXT_PUBLIC_SUPABASE_URL = "https://project.supabase.co";
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "public-anon-key";
}

beforeEach(() => {
  vi.clearAllMocks();
  delete process.env.NEXT_PUBLIC_SUPABASE_URL;
  delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  mocks.getCurrentUser.mockResolvedValue(HOSTED_USER);
  mocks.createSupabaseServiceRoleClient.mockReturnValue({});
  mocks.importHostedAccountData.mockResolvedValue({
    imported: { notes: 1 },
    skippedConflicts: 0,
    mediaImported: 0,
    mode: "merge",
  });
});

afterEach(() => {
  delete process.env.NEXT_PUBLIC_SUPABASE_URL;
  delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
});

describe("POST /api/account/import", () => {
  it("returns 503 in demo/unconfigured mode", async () => {
    const response = await POST(makeRequest(VALID_PAYLOAD));
    expect(response.status).toBe(503);
    expect((await response.json()).error.code).toBe("auth_not_configured");
    expect(mocks.getCurrentUser).not.toHaveBeenCalled();
  });

  it("requires CSRF and a hosted user", async () => {
    configureSupabase();
    expect((await POST(makeRequest(VALID_PAYLOAD, { csrf: false }))).status).toBe(403);

    mocks.getCurrentUser.mockResolvedValueOnce(null);
    expect((await POST(makeRequest(VALID_PAYLOAD))).status).toBe(401);

    mocks.getCurrentUser.mockResolvedValueOnce({
      id: "demo-user",
      email: null,
      name: "Demo",
      isDemo: true,
    });
    const demo = await POST(makeRequest(VALID_PAYLOAD));
    expect(demo.status).toBe(503);
    expect(mocks.createSupabaseServiceRoleClient).not.toHaveBeenCalled();
  });

  it("validates content type, body cap, JSON and the export envelope", async () => {
    configureSupabase();
    const wrongType = await POST(
      makeRequest(VALID_PAYLOAD, { contentType: "text/plain" }),
    );
    expect(wrongType.status).toBe(415);

    const declared = await POST(
      makeRequest(VALID_PAYLOAD, {
        headers: { "Content-Length": String(MAX_IMPORT_BODY_BYTES + 1) },
      }),
    );
    expect(declared.status).toBe(413);
    expect((await declared.json()).error.code).toBe("payload_too_large");

    const badJson = await POST(
      makeRequest(VALID_PAYLOAD, { rawBody: "{" }),
    );
    expect(badJson.status).toBe(400);

    const forbidden = await POST(
      makeRequest({
        ...VALID_PAYLOAD,
        data: {
          notes: [],
          credit_ledger: [{ id: "c1" }],
          subscriptions: [{ id: "s1" }],
        },
      }),
    );
    expect(forbidden.status).toBe(400);
    const forbiddenData = await forbidden.json();
    expect(forbiddenData.error.code).toBe("invalid_request");
    expect(forbiddenData.error.message).toContain("credit_ledger");
    expect(forbiddenData.error.message).toContain("subscriptions");
    expect(mocks.importHostedAccountData).not.toHaveBeenCalled();
  });

  it("requires service-role credentials", async () => {
    configureSupabase();
    mocks.createSupabaseServiceRoleClient.mockReturnValue(null);
    const response = await POST(makeRequest(VALID_PAYLOAD));
    expect(response.status).toBe(503);
    expect((await response.json()).error.code).toBe("service_role_not_configured");
    expect(mocks.importHostedAccountData).not.toHaveBeenCalled();
  });

  it("imports with the authenticated user id and default merge mode", async () => {
    configureSupabase();
    const admin = { marker: "admin" };
    mocks.createSupabaseServiceRoleClient.mockReturnValue(admin);
    const response = await POST(makeRequest(VALID_PAYLOAD));
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.json()).toEqual({
      imported: { notes: 1 },
      skippedConflicts: 0,
      mediaImported: 0,
      mode: "merge",
    });
    const [calledAdmin, userId, payload, options] =
      mocks.importHostedAccountData.mock.calls[0];
    expect(calledAdmin).toBe(admin);
    expect(userId).toBe("user-1");
    expect(payload.data.notes).toEqual([{ id: "note-1", title: "Note" }]);
    expect(options).toEqual({ mode: "merge" });
  });

  it("passes replace mode and maps validation failures to 400 without raw details", async () => {
    configureSupabase();
    mocks.importHostedAccountData.mockResolvedValueOnce({
      imported: { notes: 0 },
      skippedConflicts: 0,
      mediaImported: 0,
      mode: "replace",
    });
    const ok = await POST(
      makeRequest({ ...VALID_PAYLOAD, mode: "replace" }),
    );
    expect(ok.status).toBe(200);
    expect(mocks.importHostedAccountData.mock.calls[0][3]).toEqual({
      mode: "replace",
    });

    mocks.importHostedAccountData.mockRejectedValueOnce(
      new AccountImportError(
        "referential_integrity",
        "A note_revisions row references a missing notes id.",
      ),
    );
    const invalid = await POST(makeRequest(VALID_PAYLOAD));
    expect(invalid.status).toBe(400);
    const invalidData = await invalid.json();
    expect(invalidData.error.message).toMatch(/missing notes id/i);

    mocks.importHostedAccountData.mockRejectedValueOnce(
      new Error("secret database detail"),
    );
    const failed = await POST(makeRequest(VALID_PAYLOAD));
    expect(failed.status).toBe(500);
    const failedData = await failed.json();
    expect(failedData.error.code).toBe("internal_error");
    expect(JSON.stringify(failedData)).not.toContain("secret database detail");
  });
});
