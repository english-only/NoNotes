import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getCurrentUser: vi.fn(),
  createSupabaseServiceRoleClient: vi.fn(),
  deleteHostedUserData: vi.fn(),
}));

vi.mock("@/lib/auth/session", () => ({
  getCurrentUser: mocks.getCurrentUser,
}));

vi.mock("@/lib/database/hosted/server", () => ({
  createSupabaseServiceRoleClient: mocks.createSupabaseServiceRoleClient,
}));

vi.mock("@/lib/auth/account-data", () => ({
  deleteHostedUserData: mocks.deleteHostedUserData,
}));

import { CSRF_COOKIE, CSRF_HEADER } from "@/lib/security/constants";

import { POST } from "./route";

const CSRF = "test-csrf-token";
const HOSTED_USER = {
  id: "user-1",
  email: "u@example.com",
  name: "U",
  isDemo: false,
};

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
  return new Request("http://localhost/api/account/data/delete", {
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
  mocks.deleteHostedUserData.mockResolvedValue({
    counts: { notes: 2, cards: 3 },
    storageObjectsRemoved: 1,
  });
});

afterEach(() => {
  delete process.env.NEXT_PUBLIC_SUPABASE_URL;
  delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
});

describe("POST /api/account/data/delete", () => {
  it("returns 503 in demo/unconfigured mode", async () => {
    const response = await POST(makeRequest({ confirm: "DELETE" }));
    expect(response.status).toBe(503);
    expect((await response.json()).error.code).toBe("auth_not_configured");
    expect(mocks.deleteHostedUserData).not.toHaveBeenCalled();
  });

  it("requires CSRF, hosted auth and JSON", async () => {
    configureSupabase();
    expect(
      (await POST(makeRequest({ confirm: "DELETE" }, { csrf: false }))).status,
    ).toBe(403);

    mocks.getCurrentUser.mockResolvedValueOnce(null);
    expect((await POST(makeRequest({ confirm: "DELETE" }))).status).toBe(401);

    mocks.getCurrentUser.mockResolvedValueOnce({
      id: "demo-user",
      email: null,
      name: "Demo",
      isDemo: true,
    });
    expect((await POST(makeRequest({ confirm: "DELETE" }))).status).toBe(503);

    mocks.getCurrentUser.mockResolvedValue(HOSTED_USER);
    const wrongType = await POST(
      makeRequest({ confirm: "DELETE" }, { contentType: "text/plain" }),
    );
    expect(wrongType.status).toBe(415);
    expect(mocks.deleteHostedUserData).not.toHaveBeenCalled();
  });

  it("requires the exact confirmation body", async () => {
    configureSupabase();
    for (const body of [
      {},
      { confirm: "yes" },
      { confirm: "delete" },
      { confirm: "DELETE", extra: true },
    ]) {
      const response = await POST(makeRequest(body));
      expect(response.status).toBe(400);
      expect((await response.json()).error.code).toBe("invalid_request");
    }
    const badJson = await POST(
      makeRequest({}, { rawBody: "{" }),
    );
    expect(badJson.status).toBe(400);
    expect(mocks.deleteHostedUserData).not.toHaveBeenCalled();
  });

  it("requires service-role credentials", async () => {
    configureSupabase();
    mocks.createSupabaseServiceRoleClient.mockReturnValue(null);
    const response = await POST(makeRequest({ confirm: "DELETE" }));
    expect(response.status).toBe(503);
    expect((await response.json()).error.code).toBe("service_role_not_configured");
  });

  it("deletes user content and returns counts without deleting the account", async () => {
    configureSupabase();
    const admin = { marker: "admin" };
    mocks.createSupabaseServiceRoleClient.mockReturnValue(admin);
    const response = await POST(makeRequest({ confirm: "DELETE" }));
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.json()).toEqual({
      ok: true,
      counts: { notes: 2, cards: 3 },
      storageObjectsRemoved: 1,
    });
    expect(mocks.deleteHostedUserData).toHaveBeenCalledWith(admin, "user-1");
  });

  it("returns generic 500 on failure without leaking details", async () => {
    configureSupabase();
    mocks.deleteHostedUserData.mockRejectedValueOnce(
      new Error("secret storage detail"),
    );
    const response = await POST(makeRequest({ confirm: "DELETE" }));
    expect(response.status).toBe(500);
    const data = await response.json();
    expect(data.error.code).toBe("internal_error");
    expect(JSON.stringify(data)).not.toContain("secret storage detail");
  });
});
