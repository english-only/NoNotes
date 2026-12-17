import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";

import {
  ACCOUNT_DELETE_CONTENT_TABLES,
  deleteHostedUserData,
  listUserStoragePaths,
} from "./account-data";

type Row = Record<string, unknown>;

function fakeAdmin(options: {
  rows?: Record<string, Row[]>;
  list?: (prefix: string) => Promise<{ data: unknown; error: unknown }>;
  remove?: (paths: string[]) => Promise<{ error: unknown }>;
  deleteErrorTable?: string;
} = {}) {
  const rows = options.rows ?? {};
  const calls: Array<{
    table: string;
    op: string;
    filter?: { column: string; value: unknown };
    selected?: string;
  }> = [];
  const admin = {
    storage: {
      from: () => ({
        list:
          options.list ??
          (async () => ({ data: [], error: null })),
        remove: options.remove ?? (async () => ({ error: null })),
      }),
    },
    from(table: string) {
      const state: { filter?: { column: string; value: unknown }; selected?: string } = {};
      const builder = {
        delete() {
          return builder;
        },
        eq(column: string, value: unknown) {
          state.filter = { column, value };
          return builder;
        },
        select(columns: string) {
          state.selected = columns;
          calls.push({
            table,
            op: "delete",
            filter: state.filter,
            selected: columns,
          });
          const matching = (rows[table] ?? []).filter((row) =>
            state.filter ? row[state.filter.column] === state.filter.value : false,
          );
          return Promise.resolve({
            data:
              options.deleteErrorTable === table
                ? null
                : matching.map((row) => ({
                    [columns]: row[columns] ?? row.id ?? row.user_id,
                  })),
            error:
              options.deleteErrorTable === table
                ? { message: "secret delete detail" }
                : null,
          });
        },
      };
      return builder;
    },
  };
  return { admin: admin as unknown as SupabaseClient, calls };
}

describe("hosted delete-all-data helper", () => {
  it("lists nested user media paths and removes them", async () => {
    const admin = {
      storage: {
        from: () => ({
          list: async (prefix: string) => {
            if (prefix === "user-1") {
              return {
                data: [
                  { name: "asset-1", id: null },
                  { name: "readme.txt", id: "obj-1" },
                ],
                error: null,
              };
            }
            if (prefix === "user-1/asset-1") {
              return {
                data: [{ name: "pic.png", id: "obj-2" }],
                error: null,
              };
            }
            return { data: [], error: null };
          },
        }),
      },
    } as unknown as SupabaseClient;
    await expect(listUserStoragePaths(admin, "user-1")).resolves.toEqual([
      "user-1/asset-1/pic.png",
      "user-1/readme.txt",
    ]);
  });

  it("deletes only user-scoped content tables and storage, never billing or audit", async () => {
    const rows: Record<string, Row[]> = {
      notes: [
        { id: "n1", user_id: "user-1" },
        { id: "n2", user_id: "other" },
      ],
      cards: [{ id: "c1", user_id: "user-1" }],
      subscriptions: [{ id: "s1", user_id: "user-1" }],
      credit_ledger: [{ id: "l1", user_id: "user-1" }],
      audit_log: [{ id: "a1", user_id: "user-1" }],
      profiles: [{ user_id: "user-1" }],
    };
    const removedPaths: string[][] = [];
    const { admin, calls } = fakeAdmin({
      rows,
      list: async (prefix) =>
        prefix === "user-1"
          ? {
              data: [{ name: "asset-1", id: null }],
              error: null,
            }
          : {
              data: [{ name: "pic.png", id: "obj-1" }],
              error: null,
            },
      remove: async (paths) => {
        removedPaths.push(paths);
        return { error: null };
      },
    });

    const result = await deleteHostedUserData(admin, "user-1");
    expect(removedPaths).toEqual([["user-1/asset-1/pic.png"]]);
    expect(result.storageObjectsRemoved).toBe(1);
    expect(result.counts.notes).toBe(1);
    expect(result.counts.cards).toBe(1);
    expect(result.counts.user_settings).toBe(0);

    const deletedTables = calls.map((call) => call.table);
    expect(deletedTables).toEqual([...ACCOUNT_DELETE_CONTENT_TABLES]);
    for (const kept of [
      "profiles",
      "subscriptions",
      "purchases",
      "credit_ledger",
      "audit_log",
      "analytics_events",
    ]) {
      expect(deletedTables).not.toContain(kept);
    }
    expect(calls.every((call) => call.filter?.column === "user_id")).toBe(true);
    expect(calls.every((call) => call.filter?.value === "user-1")).toBe(true);
    expect(calls.find((call) => call.table === "user_settings")?.selected).toBe(
      "user_id",
    );
  });

  it("aborts before deleting rows when storage removal fails", async () => {
    const { admin, calls } = fakeAdmin({
      rows: { notes: [{ id: "n1", user_id: "user-1" }] },
      list: async () => ({
        data: [{ name: "file.png", id: "obj-1" }],
        error: null,
      }),
      remove: async () => ({ error: { message: "storage down" } }),
    });
    await expect(deleteHostedUserData(admin, "user-1")).rejects.toThrow(/media/i);
    expect(calls).toHaveLength(0);
  });

  it("throws a generic error when a table delete fails", async () => {
    const { admin } = fakeAdmin({ deleteErrorTable: "notes" });
    const error = await deleteHostedUserData(admin, "user-1").catch(
      (cause: unknown) => cause,
    );
    expect(error).toBeInstanceOf(Error);
    expect(String((error as Error).message)).not.toContain("secret delete detail");
  });

  it("requires a user id", async () => {
    const { admin } = fakeAdmin();
    await expect(deleteHostedUserData(admin, "")).rejects.toThrow(/user id/i);
  });
});
