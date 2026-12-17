import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";

import { deleteHostedAccount, exportAccountData } from "./account";

function fakeAdmin(options: {
  list?: (prefix: string) => Promise<{ data: unknown; error: unknown }>;
  remove?: (paths: string[]) => Promise<{ error: unknown }>;
  deleteUser?: (id: string) => Promise<{ error: unknown }>;
}) {
  return {
    storage: {
      from: () => ({
        list: (prefix: string) => options.list?.(prefix) ?? Promise.resolve({ data: [], error: null }),
        remove: (paths: string[]) => options.remove?.(paths) ?? Promise.resolve({ error: null }),
      }),
    },
    auth: {
      admin: {
        deleteUser: (id: string) => options.deleteUser?.(id) ?? Promise.resolve({ error: null }),
      },
    },
  } as unknown as SupabaseClient;
}

describe("account helpers", () => {
  it("exports only the authenticated client's rows across all tables", async () => {
    const eqCalls: Array<{ table: string; column: string; value: string }> = [];
    const from = vi.fn().mockImplementation((table: string) => ({
      select: () => ({
        eq: async (column: string, value: string) => {
          eqCalls.push({ table, column, value });
          return { data: null, error: null };
        },
      }),
    }));
    const supabase = { from } as unknown as SupabaseClient;

    const payload = await exportAccountData(supabase, {
      id: "user-1",
      email: "u@example.com",
      name: "U",
    });

    expect(payload.format).toBe("manan-export/v2");
    expect(payload.data.notes).toEqual([]);
    expect(payload.media).toEqual([]);
    expect(eqCalls.length).toBeGreaterThan(25);
    expect(eqCalls.every((call) => call.column === "user_id" && call.value === "user-1")).toBe(
      true,
    );
  });

  it("embeds media bytes from private storage as base64 with metadata", async () => {
    const png = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    const mediaRow = {
      id: "asset-1",
      user_id: "user-1",
      storage_path: "user-1/asset-1/pic.png",
      mime_type: "image/png",
      size_bytes: 999,
      width: 640,
      height: 480,
      created_at: "2026-01-01T00:00:00.000Z",
    };
    const from = vi.fn().mockImplementation((table: string) => ({
      select: () => ({
        eq: async () => ({
          data: table === "media_assets" ? [mediaRow] : [],
          error: null,
        }),
      }),
    }));
    const download = vi.fn(async () => ({
      data: new Blob([png], { type: "image/png" }),
      error: null,
    }));
    const admin = {
      storage: { from: () => ({ download }) },
    } as unknown as SupabaseClient;

    const payload = await exportAccountData(
      { from } as unknown as SupabaseClient,
      { id: "user-1", email: null, name: "U" },
      { admin, now: () => new Date("2026-02-03T04:05:06.000Z") },
    );

    expect(download).toHaveBeenCalledWith("user-1/asset-1/pic.png");
    expect(payload.exportedAt).toBe("2026-02-03T04:05:06.000Z");
    expect(payload.media).toHaveLength(1);
    expect(payload.media[0]).toMatchObject({
      assetId: "asset-1",
      storagePath: "user-1/asset-1/pic.png",
      mimeType: "image/png",
      sizeBytes: png.byteLength,
      width: 640,
      height: 480,
      base64: Buffer.from(png).toString("base64"),
    });
    expect(payload.media[0].sha256).toMatch(/^[a-f0-9]{64}$/);
  });

  it("fails an export with media instead of returning a partial payload when admin is absent", async () => {
    const from = vi.fn().mockImplementation((table: string) => ({
      select: () => ({
        eq: async () => ({
          data:
            table === "media_assets"
              ? [
                  {
                    id: "asset-1",
                    storage_path: "user-1/asset-1/pic.png",
                    mime_type: "image/png",
                  },
                ]
              : [],
          error: null,
        }),
      }),
    }));
    await expect(
      exportAccountData(
        { from } as unknown as SupabaseClient,
        { id: "user-1", email: null, name: "U" },
      ),
    ).rejects.toThrow(/media/i);
  });

  it("fails loudly when a media object cannot be downloaded or is outside the user folder", async () => {
    const mediaRow = {
      id: "asset-1",
      storage_path: "user-1/asset-1/pic.png",
      mime_type: "image/png",
    };
    const from = vi.fn().mockImplementation((table: string) => ({
      select: () => ({
        eq: async () => ({
          data: table === "media_assets" ? [mediaRow] : [],
          error: null,
        }),
      }),
    }));
    const adminFail = {
      storage: {
        from: () => ({
          download: async () => ({ data: null, error: { message: "boom" } }),
        }),
      },
    } as unknown as SupabaseClient;
    await expect(
      exportAccountData(
        { from } as unknown as SupabaseClient,
        { id: "user-1", email: null, name: "U" },
        { admin: adminFail },
      ),
    ).rejects.toThrow(/asset-1/);

    const foreignRow = { ...mediaRow, storage_path: "other-user/asset-1/pic.png" };
    const fromForeign = vi.fn().mockImplementation((table: string) => ({
      select: () => ({
        eq: async () => ({
          data: table === "media_assets" ? [foreignRow] : [],
          error: null,
        }),
      }),
    }));
    const download = vi.fn();
    await expect(
      exportAccountData(
        { from: fromForeign } as unknown as SupabaseClient,
        { id: "user-1", email: null, name: "U" },
        {
          admin: {
            storage: { from: () => ({ download }) },
          } as unknown as SupabaseClient,
        },
      ),
    ).rejects.toThrow(/storage folder/i);
    expect(download).not.toHaveBeenCalled();
  });

  it("deletes nested storage objects before deleting the auth user", async () => {
    const calls: string[] = [];
    const admin = fakeAdmin({
      list: async (prefix) => {
        calls.push(`list:${prefix}`);
        if (prefix === "user-1") {
          return {
            data: [
              { name: "asset-1", id: null },
              { name: "readme.txt", id: "obj-1" },
            ],
            error: null,
          };
        }
        return { data: [{ name: "page.png", id: "obj-2" }], error: null };
      },
      remove: async (paths) => {
        calls.push(`remove:${paths.join(",")}`);
        return { error: null };
      },
      deleteUser: async (id) => {
        calls.push(`deleteUser:${id}`);
        return { error: null };
      },
    });

    await deleteHostedAccount(admin, "user-1");
    expect(calls).toContain("remove:user-1/asset-1/page.png,user-1/readme.txt");
    expect(calls[calls.length - 1]).toBe("deleteUser:user-1");
  });

  it("stops before deleting the auth user if storage deletion fails", async () => {
    const deleteUser = vi.fn();
    const admin = fakeAdmin({
      list: async () => ({ data: [{ name: "file.txt", id: "obj" }], error: null }),
      remove: async () => ({ error: { message: "storage down" } }),
      deleteUser,
    });

    await expect(deleteHostedAccount(admin, "user-1")).rejects.toThrow(/media/i);
    expect(deleteUser).not.toHaveBeenCalled();
  });
});
