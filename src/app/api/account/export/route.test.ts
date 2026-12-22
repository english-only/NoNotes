import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getCurrentUser: vi.fn(),
  createSupabaseServerClient: vi.fn(),
  createSupabaseServiceRoleClient: vi.fn(),
}));

vi.mock("@/lib/auth/session", () => ({
  getCurrentUser: mocks.getCurrentUser,
}));

vi.mock("@/lib/database/hosted/server", () => ({
  createSupabaseServerClient: mocks.createSupabaseServerClient,
  createSupabaseServiceRoleClient: mocks.createSupabaseServiceRoleClient,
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
          data:
            table === "media_assets"
              ? []
              : [{ id: `${table}-row`, user_id: "user-1" }],
          error: null,
        }),
      }),
    }));
    mocks.createSupabaseServerClient.mockResolvedValue({ from });
    mocks.createSupabaseServiceRoleClient.mockReturnValue(null);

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

  it("includes hosted media base64 by reading private storage with the service-role client", async () => {
    configureSupabase();
    mocks.getCurrentUser.mockResolvedValue({
      id: "user-1",
      email: "u@example.com",
      name: "U",
      isDemo: false,
    });
    const png = Uint8Array.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
    ]);
    const from = vi.fn().mockImplementation((table: string) => ({
      select: () => ({
        eq: async () => ({
          data:
            table === "media_assets"
              ? [
                  {
                    id: "asset-1",
                    user_id: "user-1",
                    storage_path: "user-1/asset-1/pic.png",
                    mime_type: "image/png",
                    size_bytes: png.byteLength,
                    width: 320,
                    height: 240,
                  },
                ]
              : [],
          error: null,
        }),
      }),
    }));
    mocks.createSupabaseServerClient.mockResolvedValue({ from });
    const download = vi.fn(async () => ({
      data: new Blob([png], { type: "image/png" }),
      error: null,
    }));
    const admin = {
      storage: { from: () => ({ download }) },
    };
    mocks.createSupabaseServiceRoleClient.mockReturnValue(admin);

    const response = await GET();
    expect(response.status).toBe(200);
    const data = await response.json();
    expect(data.format).toBe("manan-export/v2");
    expect(data.media).toHaveLength(1);
    expect(data.media[0]).toMatchObject({
      assetId: "asset-1",
      mimeType: "image/png",
      width: 320,
      height: 240,
      base64: Buffer.from(png).toString("base64"),
    });
    expect(download).toHaveBeenCalledWith("user-1/asset-1/pic.png");
  });

  it("fails with a generic 500 when media exists but service-role storage is unavailable", async () => {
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
          data:
            table === "media_assets"
              ? [
                  {
                    id: "asset-1",
                    user_id: "user-1",
                    storage_path: "user-1/asset-1/pic.png",
                    mime_type: "image/png",
                  },
                ]
              : [],
          error: null,
        }),
      }),
    }));
    mocks.createSupabaseServerClient.mockResolvedValue({ from });
    mocks.createSupabaseServiceRoleClient.mockReturnValue(null);

    const response = await GET();
    expect(response.status).toBe(500);
    expect((await response.json()).error.code).toBe("internal_error");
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
