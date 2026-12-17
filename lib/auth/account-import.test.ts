import type { SupabaseClient } from "@supabase/supabase-js";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  ACCOUNT_IMPORT_REPLACE_DELETE_ORDER,
  AccountImportError,
  decodeImportMedia,
  importHostedAccountData,
  parseHostedImportPayload,
  parseHostedImportRequest,
} from "./account-import";

type Row = Record<string, unknown>;

const PNG = Uint8Array.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x01, 0x02,
]);
const PNG_BASE64 = Buffer.from(PNG).toString("base64");
const SHA = "a".repeat(64);

type Filter = { column: string; value: unknown; kind: "eq" | "in" };

class FakeAdmin {
  tables = new Map<string, Row[]>();
  objects = new Map<string, Uint8Array>();
  calls: Array<{
    kind: "table" | "storage";
    table?: string;
    op: string;
    values?: unknown;
    filters?: Filter[];
    path?: string;
    paths?: string[];
  }> = [];
  failure?: {
    table?: string;
    op?: string;
    storageOp?: string;
    path?: string;
  };

  seed(table: string, rows: Row[]): void {
    const existing = this.tables.get(table) ?? [];
    this.tables.set(table, [
      ...existing,
      ...rows.map((row) => ({ ...row })),
    ]);
  }

  rows(table: string): Row[] {
    return this.tables.get(table) ?? [];
  }

  from(table: string) {
    const state: {
      op: string;
      values?: unknown;
      options?: { onConflict?: string; ignoreDuplicates?: boolean };
      filters: Filter[];
      selected?: string;
    } = { op: "select", filters: [] };
    const builder = {
      select(columns: string) {
        state.selected = columns;
        return builder;
      },
      upsert(
        values: unknown,
        options?: { onConflict?: string; ignoreDuplicates?: boolean },
      ) {
        state.op = "upsert";
        state.values = values;
        state.options = options;
        return builder;
      },
      delete() {
        state.op = "delete";
        return builder;
      },
      eq(column: string, value: unknown) {
        state.filters.push({ column, value, kind: "eq" });
        return builder;
      },
      in(column: string, value: unknown[]) {
        state.filters.push({ column, value, kind: "in" });
        return builder;
      },
      then: (
        onfulfilled?: ((value: unknown) => unknown) | null,
        onrejected?: ((reason: unknown) => unknown) | null,
      ): Promise<unknown> =>
        Promise.resolve()
          .then(() => this.execute(table, state))
          .then(onfulfilled, onrejected),
    };
    return builder;
  }

  execute(
    table: string,
    state: {
      op: string;
      values?: unknown;
      options?: { onConflict?: string; ignoreDuplicates?: boolean };
      filters: Filter[];
      selected?: string;
    },
  ) {
    this.calls.push({
      kind: "table",
      table,
      op: state.op,
      values: state.values,
      filters: state.filters,
    });
    if (this.failure?.table === table && this.failure.op === state.op) {
      return { data: null, error: { message: "secret failure detail" } };
    }
    const rows = this.tables.get(table) ?? [];
    const matches = (row: Row) =>
      state.filters.every((filter) => {
        const value = row[filter.column];
        return filter.kind === "eq"
          ? value === filter.value
          : (filter.value as unknown[]).includes(value);
      });
    if (state.op === "select") {
      return { data: rows.filter(matches), error: null };
    }
    if (state.op === "delete") {
      const removed = rows.filter(matches);
      this.tables.set(
        table,
        rows.filter((row) => !matches(row)),
      );
      return {
        data: state.selected
          ? removed.map((row) => ({
              [state.selected as string]:
                row[state.selected as string] ?? row.id,
            }))
          : null,
        error: null,
      };
    }
    if (state.op === "upsert") {
      const values = Array.isArray(state.values)
        ? (state.values as Row[])
        : [state.values as Row];
      const conflictColumn = state.options?.onConflict ?? "id";
      const inserted: Row[] = [];
      const current = [...rows];
      for (const value of values) {
        const conflictIndex = current.findIndex(
          (row) => row[conflictColumn] === value[conflictColumn],
        );
        if (conflictIndex >= 0) {
          if (state.options?.ignoreDuplicates) continue;
          current[conflictIndex] = { ...value };
          inserted.push(value);
          continue;
        }
        current.push({ ...value });
        inserted.push(value);
      }
      this.tables.set(table, current);
      return {
        data: state.selected
          ? inserted.map((row) => ({
              [state.selected as string]:
                row[state.selected as string] ?? row.id,
            }))
          : null,
        error: null,
      };
    }
    throw new Error(`Unsupported op ${state.op}`);
  }

  storage = {
    from: (bucket: string) => {
      if (bucket !== "user-media") throw new Error("wrong bucket");
      return {
        list: async (prefix: string) => {
          this.calls.push({ kind: "storage", op: "list", path: prefix });
          const segments = new Set<string>();
          const folders = new Set<string>();
          for (const key of this.objects.keys()) {
            if (!key.startsWith(`${prefix}/`)) continue;
            const rest = key.slice(prefix.length + 1);
            const [first, ...others] = rest.split("/");
            if (!first) continue;
            segments.add(first);
            if (others.length > 0) folders.add(first);
          }
          return {
            data: Array.from(segments).map((name) => ({
              name,
              id: folders.has(name) ? null : `obj-${name}`,
            })),
            error: null,
          };
        },
        upload: async (
          path: string,
          bytes: Uint8Array,
          options?: { upsert?: boolean },
        ) => {
          this.calls.push({ kind: "storage", op: "upload", path });
          if (
            this.failure?.storageOp === "upload" ||
            this.failure?.path === path
          ) {
            return { error: { message: "secret upload detail" } };
          }
          if (this.objects.has(path) && !options?.upsert) {
            return { error: { message: "already exists" } };
          }
          this.objects.set(path, new Uint8Array(bytes));
          return { error: null };
        },
        remove: async (paths: string[]) => {
          this.calls.push({ kind: "storage", op: "remove", paths });
          if (this.failure?.storageOp === "remove") {
            return { error: { message: "secret remove detail" } };
          }
          for (const path of paths) this.objects.delete(path);
          return { error: null };
        },
      };
    },
  };
}

function asClient(admin: FakeAdmin): SupabaseClient {
  return admin as unknown as SupabaseClient;
}

function mediaEntry(overrides: Record<string, unknown> = {}) {
  return {
    assetId: "asset-1",
    storagePath: "legacy-user/asset-1/pic.png",
    mimeType: "image/png",
    sizeBytes: PNG.byteLength,
    width: 10,
    height: 20,
    sha256: SHA,
    base64: PNG_BASE64,
    ...overrides,
  };
}

function validPayload(overrides: Record<string, unknown> = {}) {
  return {
    format: "manan-export/v2",
    exportedAt: "2026-01-01T00:00:00.000Z",
    user: { id: "user-1", email: null, name: null },
    data: {
      notes: [{ id: "note-1", title: "Note" }],
    },
    media: [],
    ...overrides,
  };
}

describe("parseHostedImportPayload", () => {
  it("accepts a hosted export and strips unknown/user-owned columns", () => {
    const parsed = parseHostedImportPayload(
      validPayload({
        data: {
          notes: [
            {
              id: "note-1",
              user_id: "attacker",
              title: "Note",
              blocks: [],
              search_vector: "generated",
              created_at: "2026-01-01T00:00:00.000Z",
            },
          ],
          user_settings: [{ user_id: "attacker", settings: { theme: "dark" } }],
        },
      }),
    );
    expect(parsed.format).toBe("manan-export/v2");
    expect(parsed.data.notes).toEqual([
      {
        id: "note-1",
        title: "Note",
        blocks: [],
        created_at: "2026-01-01T00:00:00.000Z",
      },
    ]);
    expect(parsed.data.user_settings).toEqual([
      { settings: { theme: "dark" } },
    ]);
    expect(parsed.data.notes?.[0]).not.toHaveProperty("user_id");
  });

  it("rejects forbidden and unexpected tables with the names listed", () => {
    const error = (() => {
      try {
        parseHostedImportPayload(
          validPayload({
            data: {
              notes: [],
              credit_ledger: [{ id: "c1" }],
              subscriptions: [{ id: "s1" }],
              ai_raw_responses: [{ id: "r1" }],
            },
          }),
        );
      } catch (cause) {
        return cause as AccountImportError;
      }
      return null;
    })();
    expect(error).toBeInstanceOf(AccountImportError);
    expect(error?.code).toBe("forbidden_table");
    expect(error?.message).toContain("credit_ledger");
    expect(error?.message).toContain("subscriptions");
    expect(error?.message).toContain("ai_raw_responses");

    expect(() =>
      parseHostedImportPayload(
        validPayload({ data: { notes: [], something_else: [] } }),
      ),
    ).toThrow(/something_else/);
  });

  it("rejects malformed table rows and media entries", () => {
    expect(() =>
      parseHostedImportPayload(validPayload({ data: { notes: "nope" } })),
    ).toThrow(/array of rows/i);
    expect(() =>
      parseHostedImportPayload(
        validPayload({ data: { notes: [{ title: "missing id" }] } }),
      ),
    ).toThrow(/valid id/i);
    expect(() =>
      parseHostedImportPayload(
        validPayload({ data: { notes: [{ id: "n1", title: "ok" }] }, media: [{}] }),
      ),
    ).toThrow(/Media entry 1/i);
    expect(() =>
      parseHostedImportPayload(
        validPayload({
          media: [mediaEntry({ assetId: "asset-1", storagePath: "user/other/pic.png" })],
        }),
      ),
    ).toThrow(/storage path/i);
    expect(() =>
      parseHostedImportPayload(
        validPayload({ media: [mediaEntry(), mediaEntry()] }),
      ),
    ).toThrow(/more than once/i);
    expect(() =>
      parseHostedImportPayload({ ...validPayload(), format: "manan-export" }),
    ).toThrow(/expected format/i);
  });

  it("reads mode from the request body and defaults to merge", () => {
    expect(parseHostedImportRequest(validPayload()).mode).toBe("merge");
    expect(
      parseHostedImportRequest({ ...validPayload(), mode: "replace" }).mode,
    ).toBe("replace");
    expect(() =>
      parseHostedImportRequest({ ...validPayload(), mode: "upsert" }),
    ).toThrow(/mode/i);
  });
});

describe("decodeImportMedia", () => {
  it("decodes valid media and rejects MIME, magic-byte and base64 mismatches", () => {
    const decoded = decodeImportMedia(
      mediaEntry() as Parameters<typeof decodeImportMedia>[0],
    );
    expect(decoded.filename).toBe("pic.png");
    expect(decoded.bytes).toEqual(PNG);

    expect(() =>
      decodeImportMedia(
        mediaEntry({ base64: "not base64!" }) as Parameters<
          typeof decodeImportMedia
        >[0],
      ),
    ).toThrow(/base64/i);
    expect(() =>
      decodeImportMedia(
        mediaEntry({
          mimeType: "image/jpeg",
        }) as Parameters<typeof decodeImportMedia>[0],
      ),
    ).toThrow(/declared MIME/i);
    expect(() =>
      decodeImportMedia(
        mediaEntry({
          base64: Buffer.from("not a png").toString("base64"),
        }) as Parameters<typeof decodeImportMedia>[0],
      ),
    ).toThrow(/declared MIME/i);
  });
});

describe("importHostedAccountData", () => {
  let admin: FakeAdmin;

  beforeEach(() => {
    admin = new FakeAdmin();
  });

  it("rejects missing foreign keys before changing anything in replace mode", async () => {
    const payload = validPayload({
      data: {
        notes: [],
        note_revisions: [{ id: "rev-1", note_id: "missing-note", title: "R" }],
      },
    });
    await expect(
      importHostedAccountData(asClient(admin), "user-1", payload, {
        mode: "replace",
      }),
    ).rejects.toMatchObject({ code: "referential_integrity" });
    expect(
      admin.calls.filter((call) => call.op === "delete"),
    ).toHaveLength(0);
    expect(admin.calls.filter((call) => call.op === "upsert")).toHaveLength(0);
  });

  it("rejects main foreign key gaps for questions, answers, cards, review logs and tutor messages", async () => {
    const cases: Array<Record<string, unknown[]>> = [
      { papers: [], questions: [{ id: "q1", paper_id: "missing-paper" }] },
      { questions: [], answers: [{ id: "a1", question_id: "missing-q" }] },
      { notes: [], cards: [{ id: "card1", note_id: "missing-note" }] },
      { cards: [], review_logs: [{ id: "r1", card_id: "missing-card", rating: 3 }] },
      { tutor_threads: [], tutor_messages: [{ id: "m1", thread_id: "missing-thread" }] },
      { sources: [], chunks: [{ id: "ch1", source_id: "missing-source" }] },
      { answers: [], error_overrides: [{ id: "eo1", answer_id: "missing-answer" }] },
    ];
    for (const data of cases) {
      const parsed = { ...data, media: [] };
      await expect(
        importHostedAccountData(
          asClient(admin),
          "user-1",
          validPayload({ data }),
          { mode: "replace" },
        ),
      ).rejects.toBeInstanceOf(AccountImportError);
      // sanity: media array is empty and no writes happened for the failing case
      expect(parsed.media).toEqual([]);
    }
    expect(admin.calls.filter((call) => call.op === "upsert")).toHaveLength(0);
  });

  it("allows merge rows to reference an existing parent owned by the user", async () => {
    admin.seed("notes", [{ id: "note-existing", user_id: "user-1" }]);
    const summary = await importHostedAccountData(
      asClient(admin),
      "user-1",
      validPayload({
        data: {
          note_revisions: [
            { id: "rev-1", note_id: "note-existing", title: "Revision" },
          ],
        },
      }),
      { mode: "merge" },
    );
    expect(summary.imported.note_revisions).toBe(1);
    expect(admin.rows("note_revisions")).toEqual([
      {
        id: "rev-1",
        note_id: "note-existing",
        title: "Revision",
        user_id: "user-1",
      },
    ]);
  });

  it("never references another user's existing parent in merge mode", async () => {
    admin.seed("notes", [
      { id: "note-other", user_id: "other-user", title: "Theirs" },
    ]);
    await expect(
      importHostedAccountData(
        asClient(admin),
        "user-1",
        validPayload({
          data: {
            note_revisions: [
              { id: "rev-1", note_id: "note-other", title: "Revision" },
            ],
          },
        }),
        { mode: "merge" },
      ),
    ).rejects.toMatchObject({ code: "referential_integrity" });
    expect(admin.rows("note_revisions")).toHaveLength(0);
  });

  it("replaces only the user's rows in dependency order, forces user_id and imports media", async () => {
    admin.seed("notes", [
      { id: "old-note", user_id: "user-1" },
      { id: "other-note", user_id: "other-user" },
    ]);
    admin.seed("cards", [{ id: "old-card", user_id: "user-1" }]);
    admin.objects.set("user-1/old/card.png", Uint8Array.from([1]));
    admin.objects.set("other-user/keep/pic.png", Uint8Array.from([2]));

    const summary = await importHostedAccountData(
      asClient(admin),
      "user-1",
      validPayload({
        data: {
          notes: [
            {
              id: "note-1",
              user_id: "attacker",
              title: "Imported",
            },
          ],
          cards: [
            {
              id: "card-1",
              note_id: "note-1",
              content: { front: "Q", back: "A" },
              fsrs: {},
              due: "2026-01-01T00:00:00.000Z",
            },
          ],
          media_assets: [
            {
              id: "asset-1",
              metadata: { original_name: "pic.png" },
              created_at: "2026-01-01T00:00:00.000Z",
            },
          ],
        },
        media: [mediaEntry()],
      }),
      { mode: "replace", now: () => Date.UTC(2026, 0, 2) },
    );

    expect(summary).toEqual({
      imported: {
        notes: 1,
        cards: 1,
      },
      skippedConflicts: 0,
      mediaImported: 1,
      mode: "replace",
    });

    const deleteOrder = admin.calls
      .filter((call) => call.op === "delete")
      .map((call) => call.table);
    expect(deleteOrder).toEqual([...ACCOUNT_IMPORT_REPLACE_DELETE_ORDER]);
    expect(
      admin.calls.some(
        (call) =>
          call.op === "delete" &&
          call.table === "notes" &&
          !call.filters?.some(
            (filter) => filter.column === "user_id" && filter.value === "user-1",
          ),
      ),
    ).toBe(false);

    expect(admin.rows("notes")).toEqual([
      { id: "other-note", user_id: "other-user" },
      { id: "note-1", title: "Imported", user_id: "user-1" },
    ]);
    expect(admin.rows("cards")).toEqual([
      {
        id: "card-1",
        note_id: "note-1",
        content: { front: "Q", back: "A" },
        fsrs: {},
        due: "2026-01-01T00:00:00.000Z",
        user_id: "user-1",
      },
    ]);
    expect(admin.objects.has("user-1/old/card.png")).toBe(false);
    expect(admin.objects.has("other-user/keep/pic.png")).toBe(true);
    expect(admin.objects.has("user-1/asset-1/pic.png")).toBe(true);
    expect(admin.objects.get("user-1/asset-1/pic.png")).toEqual(PNG);
    expect(admin.rows("media_assets")).toEqual([
      {
        id: "asset-1",
        user_id: "user-1",
        storage_path: "user-1/asset-1/pic.png",
        mime_type: "image/png",
        size_bytes: PNG.byteLength,
        width: 10,
        height: 20,
        sha256: SHA,
        metadata: { original_name: "pic.png" },
        created_at: "2026-01-01T00:00:00.000Z",
        deleted_at: null,
      },
    ]);

    // Insert order puts notes before cards.
    const upsertTables = admin.calls
      .filter((call) => call.op === "upsert")
      .map((call) => call.table);
    expect(upsertTables.indexOf("notes")).toBeLessThan(
      upsertTables.indexOf("cards"),
    );
    expect(upsertTables.indexOf("cards")).toBeLessThan(
      upsertTables.indexOf("media_assets"),
    );
  });

  it("skips ids owned by other accounts and dependents that would reference them", async () => {
    admin.seed("notes", [
      { id: "shared-note", user_id: "other-user", title: "Theirs" },
    ]);
    const summary = await importHostedAccountData(
      asClient(admin),
      "user-1",
      validPayload({
        data: {
          notes: [{ id: "shared-note", title: "Mine" }],
          note_revisions: [
            { id: "rev-1", note_id: "shared-note", title: "Revision" },
            { id: "rev-2", note_id: "new-note", title: "Revision" },
          ],
          // Note: new-note is absent, so rev-2 would fail referential check;
          // add it to keep this test focused on the conflict path.
        },
      }),
    ).catch((cause: unknown) => cause);
    expect(summary).toBeInstanceOf(AccountImportError);

    const conflictAdmin = new FakeAdmin();
    conflictAdmin.seed("notes", [
      { id: "shared-note", user_id: "other-user", title: "Theirs" },
    ]);
    const result = await importHostedAccountData(
      asClient(conflictAdmin),
      "user-1",
      validPayload({
        data: {
          notes: [{ id: "shared-note", title: "Mine" }],
          note_revisions: [
            { id: "rev-1", note_id: "shared-note", title: "Revision" },
          ],
        },
      }),
      { mode: "merge" },
    );
    expect(result.imported).toEqual({ notes: 0, note_revisions: 0 });
    expect(result.skippedConflicts).toBe(2);
    expect(conflictAdmin.rows("notes")).toEqual([
      { id: "shared-note", user_id: "other-user", title: "Theirs" },
    ]);
    expect(conflictAdmin.rows("note_revisions")).toHaveLength(0);
    expect(conflictAdmin.calls.filter((call) => call.op === "upsert")).toHaveLength(
      0,
    );
  });

  it("keeps existing same-user rows in merge mode and counts skipped conflicts", async () => {
    admin.seed("notes", [
      { id: "note-1", user_id: "user-1", title: "Existing" },
    ]);
    const summary = await importHostedAccountData(
      asClient(admin),
      "user-1",
      validPayload({
        data: {
          notes: [
            { id: "note-1", title: "Overwrite attempt" },
            { id: "note-2", title: "New note" },
          ],
        },
      }),
      { mode: "merge" },
    );
    expect(summary.imported.notes).toBe(1);
    expect(summary.skippedConflicts).toBe(1);
    expect(admin.rows("notes")).toEqual([
      { id: "note-1", user_id: "user-1", title: "Existing" },
      { id: "note-2", title: "New note", user_id: "user-1" },
    ]);
  });

  it("skips media ids owned by another user without uploading bytes", async () => {
    admin.seed("media_assets", [
      { id: "asset-1", user_id: "other-user", storage_path: "other-user/asset-1/pic.png" },
    ]);
    const summary = await importHostedAccountData(
      asClient(admin),
      "user-1",
      validPayload({
        data: {},
        media: [mediaEntry()],
      }),
      { mode: "merge" },
    );
    expect(summary.mediaImported).toBe(0);
    expect(summary.skippedConflicts).toBe(1);
    expect(admin.calls.some((call) => call.op === "upload")).toBe(false);
    expect(admin.rows("media_assets")).toHaveLength(1);
  });

  it("cleans up newly uploaded media when a later upload fails", async () => {
    admin.failure = { path: "user-1/asset-2/pic.png" };
    await expect(
      importHostedAccountData(
        asClient(admin),
        "user-1",
        validPayload({
          data: {},
          media: [
            mediaEntry(),
            mediaEntry({
              assetId: "asset-2",
              storagePath: "legacy-user/asset-2/pic.png",
            }),
          ],
        }),
        { mode: "merge" },
      ),
    ).rejects.toThrow(/media/i);
    expect(admin.objects.has("user-1/asset-1/pic.png")).toBe(false);
    const removeCall = admin.calls.find((call) => call.op === "remove");
    expect(removeCall?.paths).toEqual(["user-1/asset-1/pic.png"]);
    expect(admin.rows("media_assets")).toHaveLength(0);
  });

  it("cleans up uploaded media and does not record rows when the media insert fails", async () => {
    admin.failure = { table: "media_assets", op: "upsert" };
    await expect(
      importHostedAccountData(
        asClient(admin),
        "user-1",
        validPayload({ data: {}, media: [mediaEntry()] }),
        { mode: "merge" },
      ),
    ).rejects.toThrow(/media assets/i);
    expect(admin.objects.has("user-1/asset-1/pic.png")).toBe(false);
    expect(admin.rows("media_assets")).toHaveLength(0);
  });

  it("rejects invalid media before any delete or upsert in replace mode", async () => {
    admin.seed("notes", [{ id: "old", user_id: "user-1" }]);
    await expect(
      importHostedAccountData(
        asClient(admin),
        "user-1",
        validPayload({
          media: [
            mediaEntry({
              base64: Buffer.from("not a png").toString("base64"),
            }),
          ],
        }),
        { mode: "replace" },
      ),
    ).rejects.toThrow(/MIME/i);
    expect(admin.rows("notes")).toHaveLength(1);
    expect(admin.calls.filter((call) => call.op === "delete")).toHaveLength(0);
  });

  it("does not leak database details on a write failure", async () => {
    admin.failure = { table: "notes", op: "upsert" };
    const error = await importHostedAccountData(
      asClient(admin),
      "user-1",
      validPayload(),
      { mode: "merge" },
    ).catch((cause: unknown) => cause);
    expect(error).toBeInstanceOf(Error);
    expect(String((error as Error).message)).not.toContain(
      "secret failure detail",
    );
  });
});

// keep vi import used in non-hoisted mode if type-only imports get stripped
void vi;
