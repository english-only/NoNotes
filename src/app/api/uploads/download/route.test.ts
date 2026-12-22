import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getCurrentUser: vi.fn(),
  createSupabaseServiceRoleClient: vi.fn(),
  download: vi.fn(),
}));

vi.mock("@/lib/auth/session", () => ({
  getCurrentUser: mocks.getCurrentUser,
}));

vi.mock("@/lib/database/hosted/server", () => ({
  createSupabaseServiceRoleClient: mocks.createSupabaseServiceRoleClient,
}));

import { GET, __resetUploadDownloadRouteForTests } from "./route";

const HOSTED_USER = {
  id: "user-1",
  email: "u@example.com",
  name: "U",
  isDemo: false,
};

const PNG_BYTES = new Uint8Array([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x01,
]);
const PDF_BYTES = new TextEncoder().encode("%PDF-1.7\n");

type Row = {
  id: string;
  user_id: string;
  storage_path: string;
  mime_type: string;
  width?: number | null;
  height?: number | null;
  created_at?: string;
};

const DEFAULT_ROW: Row = {
  id: "asset-1",
  user_id: "user-1",
  storage_path: "user-1/asset-1/pic.png",
  mime_type: "image/png",
  width: 640,
  height: 480,
  created_at: "2026-01-02T03:04:05.000Z",
};

function makeAdmin(options: {
  rows?: Row[];
  rowError?: boolean;
  queryError?: boolean;
  storageMissing?: boolean;
} = {}) {
  const rows = options.rows ?? [DEFAULT_ROW];
  const eqCalls: Array<{ table: string; column: string; value: unknown }> = [];
  let tableName = "";
  let selected = "";
  const builder = {
    select(columns: string) {
      selected = columns;
      return builder;
    },
    eq(column: string, value: unknown) {
      eqCalls.push({ table: tableName, column, value });
      return builder;
    },
    maybeSingle: async () => {
      if (options.queryError) {
        return { data: null, error: { message: "secret query detail" } };
      }
      if (tableName !== "media_assets" || !selected) {
        return { data: null, error: null };
      }
      const idEq = eqCalls.find((call) => call.column === "id")?.value;
      const userEq = eqCalls.find((call) => call.column === "user_id")?.value;
      const match = rows.find((row) => row.id === idEq && row.user_id === userEq);
      return { data: match ?? null, error: null };
    },
  };
  const admin = {
    from(table: string) {
      tableName = table;
      if (options.rowError && table === "media_assets") {
        return builder;
      }
      return builder;
    },
    storage: options.storageMissing
      ? undefined
      : {
          from(bucket: string) {
            if (bucket !== "user-media") throw new Error("wrong bucket");
            return { download: mocks.download };
          },
        },
  };
  return { admin, eqCalls };
}

function makeRequest(
  query: string,
  options: { url?: string } = {},
): Request {
  return new Request(
    options.url ?? `http://localhost/api/uploads/download${query}`,
    { method: "GET" },
  );
}

function blob(data: Uint8Array): Blob {
  return new Blob([Uint8Array.from(data)]);
}

beforeEach(() => {
  vi.clearAllMocks();
  __resetUploadDownloadRouteForTests();
  mocks.getCurrentUser.mockResolvedValue(HOSTED_USER);
  const { admin } = makeAdmin();
  mocks.createSupabaseServiceRoleClient.mockReturnValue(admin);
  mocks.download.mockResolvedValue({ data: blob(PNG_BYTES), error: null });
});

describe("GET /api/uploads/download", () => {
  it("requires a signed-in hosted user", async () => {
    mocks.getCurrentUser.mockResolvedValueOnce(null);
    expect((await GET(makeRequest("?assetId=asset-1"))).status).toBe(401);

    mocks.getCurrentUser.mockResolvedValueOnce({
      id: "demo-user",
      email: null,
      name: "Demo",
      isDemo: true,
    });
    expect((await GET(makeRequest("?assetId=asset-1"))).status).toBe(403);
    expect(mocks.createSupabaseServiceRoleClient).not.toHaveBeenCalled();
  });

  it("validates assetId and returns 503 when uploads are not configured", async () => {
    expect((await GET(makeRequest(""))).status).toBe(400);
    expect((await GET(makeRequest("?assetId=   "))).status).toBe(400);

    mocks.createSupabaseServiceRoleClient.mockReturnValueOnce(null);
    const noAdmin = await GET(makeRequest("?assetId=asset-1"));
    expect(noAdmin.status).toBe(503);
    expect((await noAdmin.json()).error.code).toBe("uploads_not_configured");

    const { admin } = makeAdmin({ storageMissing: true });
    mocks.createSupabaseServiceRoleClient.mockReturnValueOnce(admin);
    const noStorage = await GET(makeRequest("?assetId=asset-1"));
    expect(noStorage.status).toBe(503);
  });

  it("queries by assetId and the authenticated user id only", async () => {
    const { admin, eqCalls } = makeAdmin();
    mocks.createSupabaseServiceRoleClient.mockReturnValue(admin);
    const response = await GET(
      makeRequest("?assetId=asset-1&userId=other-user"),
    );
    expect(response.status).toBe(200);
    expect(eqCalls).toEqual(
      expect.arrayContaining([
        { table: "media_assets", column: "id", value: "asset-1" },
        { table: "media_assets", column: "user_id", value: "user-1" },
      ]),
    );
    expect(eqCalls.some((call) => call.value === "other-user")).toBe(false);
  });

  it("returns image bytes with safe inline headers and metadata", async () => {
    const response = await GET(makeRequest("?assetId=asset-1"));
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("image/png");
    expect(response.headers.get("content-length")).toBe(String(PNG_BYTES.byteLength));
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(response.headers.get("x-content-type-options")).toBe("nosniff");
    expect(response.headers.get("content-disposition")).toBe("inline");
    expect(response.headers.get("x-manan-width")).toBe("640");
    expect(response.headers.get("x-manan-height")).toBe("480");
    expect(response.headers.get("x-manan-created-at")).toBe(
      String(Date.parse(DEFAULT_ROW.created_at!)),
    );
    expect(new Uint8Array(await response.arrayBuffer())).toEqual(PNG_BYTES);
  });

  it("serves PDFs as attachments", async () => {
    const { admin } = makeAdmin({
      rows: [
        {
          id: "asset-pdf",
          user_id: "user-1",
          storage_path: "user-1/asset-pdf/notes.pdf",
          mime_type: "application/pdf",
          width: null,
          height: null,
          created_at: DEFAULT_ROW.created_at,
        },
      ],
    });
    mocks.createSupabaseServiceRoleClient.mockReturnValue(admin);
    mocks.download.mockResolvedValueOnce({ data: blob(PDF_BYTES), error: null });
    const response = await GET(makeRequest("?assetId=asset-pdf"));
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("application/pdf");
    expect(response.headers.get("content-disposition")).toBe("attachment");
    expect(response.headers.get("x-manan-width")).toBeNull();
  });

  it("returns 404 for missing rows, foreign rows and missing storage objects", async () => {
    const { admin } = makeAdmin({ rows: [] });
    mocks.createSupabaseServiceRoleClient.mockReturnValue(admin);
    expect((await GET(makeRequest("?assetId=asset-1"))).status).toBe(404);

    const foreign = makeAdmin({
      rows: [{ ...DEFAULT_ROW, user_id: "other-user" }],
    });
    mocks.createSupabaseServiceRoleClient.mockReturnValue(foreign.admin);
    expect((await GET(makeRequest("?assetId=asset-1"))).status).toBe(404);

    const { admin: okAdmin } = makeAdmin();
    mocks.createSupabaseServiceRoleClient.mockReturnValue(okAdmin);
    mocks.download.mockResolvedValueOnce({
      data: null,
      error: { statusCode: 404, message: "Object not found" },
    });
    expect((await GET(makeRequest("?assetId=asset-1"))).status).toBe(404);
  });

  it("refuses rows whose MIME type is not allowlisted", async () => {
    const { admin } = makeAdmin({
      rows: [{ ...DEFAULT_ROW, mime_type: "text/html" }],
    });
    mocks.createSupabaseServiceRoleClient.mockReturnValue(admin);
    const response = await GET(makeRequest("?assetId=asset-1"));
    expect(response.status).toBe(404);
    expect(mocks.download).not.toHaveBeenCalled();
  });

  it("returns generic 500s without leaking query or storage details", async () => {
    const { admin } = makeAdmin({ queryError: true });
    mocks.createSupabaseServiceRoleClient.mockReturnValue(admin);
    const queryFail = await GET(makeRequest("?assetId=asset-1"));
    expect(queryFail.status).toBe(500);
    const queryData = await queryFail.json();
    expect(queryData.error.code).toBe("internal_error");
    expect(JSON.stringify(queryData)).not.toContain("secret query detail");

    const { admin: okAdmin } = makeAdmin();
    mocks.createSupabaseServiceRoleClient.mockReturnValue(okAdmin);
    mocks.download.mockResolvedValueOnce({
      data: null,
      error: { message: "raw storage secret" },
    });
    const downloadFail = await GET(makeRequest("?assetId=asset-1"));
    expect(downloadFail.status).toBe(500);
    const downloadData = await downloadFail.json();
    expect(JSON.stringify(downloadData)).not.toContain("raw storage secret");
  });

  it("rate limits per user", async () => {
    for (let index = 0; index < 60; index += 1) {
      const response = await GET(makeRequest("?assetId=asset-1"));
      expect(response.status).toBe(200);
    }
    const limited = await GET(makeRequest("?assetId=asset-1"));
    expect(limited.status).toBe(429);
    expect(limited.headers.get("retry-after")).toBeTruthy();
    expect((await limited.json()).error.code).toBe("rate_limit");
  });
});
