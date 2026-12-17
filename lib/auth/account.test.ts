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
    expect(eqCalls.length).toBeGreaterThan(25);
    expect(eqCalls.every((call) => call.column === "user_id" && call.value === "user-1")).toBe(
      true,
    );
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
