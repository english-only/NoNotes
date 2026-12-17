import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getCurrentUser: vi.fn(),
  createSupabaseServerClient: vi.fn(),
}));

vi.mock("@/lib/auth/session", () => ({
  getCurrentUser: mocks.getCurrentUser,
}));

vi.mock("@/lib/db/hosted/server", () => ({
  createSupabaseServerClient: mocks.createSupabaseServerClient,
}));

const DEMO_USER = { id: "demo-user", email: null, name: "Demo", isDemo: true };

import { GET } from "./route";

beforeEach(() => {
  vi.clearAllMocks();
  delete process.env.NEXT_PUBLIC_SUPABASE_URL;
  delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
});

afterEach(() => {
  delete process.env.NEXT_PUBLIC_SUPABASE_URL;
  delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
});

function configureSupabase() {
  process.env.NEXT_PUBLIC_SUPABASE_URL = "https://project.supabase.co";
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "public-anon-key";
}

describe("GET /api/account/export", () => {
  it("returns a clear 503 in demo/unconfigured mode", async () => {
    const response = await GET();
    expect(response.status).toBe(503);
    const data = await response.json();
    expect(data.error.code).toBe("auth_not_configured");
    expect(mocks.getCurrentUser).not.toHaveBeenCalled();
  });

  it("requires an authenticated hosted user", async () => {
    configureSupabase();
    mocks.getCurrentUser.mockResolvedValueOnce(null);
    expect((await GET()).status).toBe(401);

    mocks.getCurrentUser.mockResolvedValueOnce(DEMO_USER);
    expect((await GET()).status).toBe(503);
  });

  it("exports user-scoped rows with a download header", async () => {
    configureSupabase();
    mocks.getCurrentUser.mockResolvedValue({
      id: "user-1",
      email: "u@example.com",
      name: "U",
      isDemo: false,
    });
    const from = vi.fn().mockImplementation((table: string) => ({
      select: () => ({
        eq: async () => ({
          data: [{ id: `${table}-row`, user_id: "user-1" }],
          error: null,
        }),
      }),
    }));
    mocks.createSupabaseServerClient.mockResolvedValue({ from });

    const response = await GET();
    expect(response.status).toBe(200);
    expect(response.headers.get("content-disposition")).toMatch(
      /^attachment; filename="manan-export-\d{4}-\d{2}-\d{2}\.json"$/,
    );
    expect(response.headers.get("cache-control")).toBe("no-store");
    const data = await response.json();
    expect(data.format).toBe("manan-export/v2");
    expect(data.user.id).toBe("user-1");
    expect(data.data.notes).toEqual([{ id: "notes-row", user_id: "user-1" }]);
    expect(data.data.credit_ledger).toHaveLength(1);
    expect(from).toHaveBeenCalledWith("notes");
    expect(from).toHaveBeenCalledWith("cards");
  });

  it("fails loudly when a table query errors so exports are not partial", async () => {
    configureSupabase();
    mocks.getCurrentUser.mockResolvedValue({
      id: "user-1",
      email: "u@example.com",
      name: "U",
      isDemo: false,
    });
    const from = vi.fn().mockImplementation((table: string) => ({
      select: () => ({
        eq: async () =>
          table === "notes"
            ? { data: null, error: { message: "boom" } }
            : { data: [], error: null },
      }),
    }));
    mocks.createSupabaseServerClient.mockResolvedValue({ from });

    const response = await GET();
    expect(response.status).toBe(500);
    expect((await response.json()).error.code).toBe("internal_error");
  });
});
