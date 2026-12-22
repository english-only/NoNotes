import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getCurrentUser: vi.fn(),
  createSupabaseServiceRoleClient: vi.fn(),
  deleteHostedAccount: vi.fn(),
}));

vi.mock("@/lib/auth/session", () => ({
  getCurrentUser: mocks.getCurrentUser,
}));

vi.mock("@/lib/database/hosted/server", () => ({
  createSupabaseServiceRoleClient: mocks.createSupabaseServiceRoleClient,
}));

vi.mock("@/lib/auth/account", () => ({
  deleteHostedAccount: mocks.deleteHostedAccount,
}));

const DEMO_USER = { id: "demo-user", email: null, name: "Demo", isDemo: true };
import { CSRF_COOKIE, CSRF_HEADER } from "@/lib/security/constants";

import { POST } from "./route";

const CSRF = "test-csrf-token";

function makeRequest(options: {
  body?: unknown;
  csrf?: boolean;
} = {}): Request {
  const headers: Record<string, string> = {};
  if (options.csrf !== false) {
    headers.Cookie = `${CSRF_COOKIE}=${CSRF}`;
    headers[CSRF_HEADER] = CSRF;
  }
  if (options.body !== undefined) headers["Content-Type"] = "application/json";
  return new Request("http://localhost/api/account/delete", {
    method: "POST",
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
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
});

afterEach(() => {
  delete process.env.NEXT_PUBLIC_SUPABASE_URL;
  delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
});

describe("POST /api/account/delete", () => {
  it("refuses insecure deletion in demo/unconfigured mode", async () => {
    const response = await POST(makeRequest());
    expect(response.status).toBe(503);
    expect((await response.json()).error.code).toBe("auth_not_configured");
    expect(mocks.deleteHostedAccount).not.toHaveBeenCalled();
  });

  it("requires CSRF, authentication and a hosted account", async () => {
    configureSupabase();
    expect((await POST(makeRequest({ csrf: false }))).status).toBe(403);

    mocks.getCurrentUser.mockResolvedValueOnce(null);
    expect((await POST(makeRequest())).status).toBe(401);

    mocks.getCurrentUser.mockResolvedValueOnce(DEMO_USER);
    expect((await POST(makeRequest())).status).toBe(503);
    expect(mocks.deleteHostedAccount).not.toHaveBeenCalled();
  });

  it("validates an optional confirmation body", async () => {
    configureSupabase();
    mocks.getCurrentUser.mockResolvedValue({
      id: "user-1",
      email: "u@example.com",
      name: "U",
      isDemo: false,
    });
    const response = await POST(makeRequest({ body: { confirm: "yes" } }));
    expect(response.status).toBe(400);
    expect((await response.json()).error.code).toBe("invalid_request");
  });

  it("requires service-role credentials before deleting", async () => {
    configureSupabase();
    mocks.getCurrentUser.mockResolvedValue({
      id: "user-1",
      email: "u@example.com",
      name: "U",
      isDemo: false,
    });
    mocks.createSupabaseServiceRoleClient.mockReturnValue(null);
    const response = await POST(makeRequest());
    expect(response.status).toBe(503);
    expect((await response.json()).error.code).toBe("service_role_not_configured");
  });

  it("deletes the authenticated user's account and storage", async () => {
    configureSupabase();
    mocks.getCurrentUser.mockResolvedValue({
      id: "user-1",
      email: "u@example.com",
      name: "U",
      isDemo: false,
    });
    const admin = { auth: { admin: { deleteUser: vi.fn() } } };
    mocks.createSupabaseServiceRoleClient.mockReturnValue(admin);
    mocks.deleteHostedAccount.mockResolvedValue(undefined);

    const response = await POST(makeRequest({ body: { confirm: "DELETE" } }));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true, deleted: true });
    expect(mocks.deleteHostedAccount).toHaveBeenCalledWith(admin, "user-1");
  });

  it("returns a generic 500 when deletion fails", async () => {
    configureSupabase();
    mocks.getCurrentUser.mockResolvedValue({
      id: "user-1",
      email: "u@example.com",
      name: "U",
      isDemo: false,
    });
    mocks.createSupabaseServiceRoleClient.mockReturnValue({});
    mocks.deleteHostedAccount.mockRejectedValue(new Error("provider detail"));

    const response = await POST(makeRequest());
    expect(response.status).toBe(500);
    const data = await response.json();
    expect(data.error.code).toBe("internal_error");
    expect(JSON.stringify(data)).not.toContain("provider detail");
  });
});
