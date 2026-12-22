import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getCurrentUser: vi.fn(),
  createSupabaseServiceRoleClient: vi.fn(),
}));

vi.mock("@/lib/auth/session", () => ({
  getCurrentUser: mocks.getCurrentUser,
}));

vi.mock("@/lib/database/hosted/server", () => ({
  createSupabaseServiceRoleClient: mocks.createSupabaseServiceRoleClient,
}));

import { CSRF_COOKIE, CSRF_HEADER } from "@/lib/security/constants";

import {
  MAX_AI_RAW_BODY_BYTES,
  POST,
  __resetAiRawRouteForTests,
} from "./route";

const CSRF = "test-csrf-token";
const HOSTED_USER = {
  id: "user-1",
  email: "u@example.com",
  name: "U",
  isDemo: false,
};
const VALID_BODY = {
  kind: "marking",
  model: "gemini-2.5-flash",
  text: "raw provider output",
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
  return new Request("http://localhost/api/ai/raw", {
    method: "POST",
    headers,
    body: options.rawBody ?? JSON.stringify(body),
  });
}

function mockAdmin(options: {
  id?: string;
  insertError?: boolean;
  inserted?: Array<Record<string, unknown>>;
} = {}) {
  const inserted = options.inserted ?? [];
  const admin = {
    from(table: string) {
      if (table !== "ai_raw_responses") throw new Error("wrong table");
      return {
        insert(row: Record<string, unknown>) {
          inserted.push(row);
          return {
            select() {
              return {
                single: async () =>
                  options.insertError
                    ? { data: null, error: { message: "secret insert detail" } }
                    : {
                        data: { id: options.id ?? "raw-1" },
                        error: null,
                      },
              };
            },
          };
        },
      };
    },
  };
  return { admin, inserted };
}

beforeEach(() => {
  vi.clearAllMocks();
  __resetAiRawRouteForTests();
  mocks.getCurrentUser.mockResolvedValue(HOSTED_USER);
  mocks.createSupabaseServiceRoleClient.mockReturnValue(mockAdmin().admin);
});

describe("POST /api/ai/raw", () => {
  it("requires CSRF, hosted auth and a non-demo user", async () => {
    const noCsrf = await POST(makeRequest(VALID_BODY, { csrf: false }));
    expect(noCsrf.status).toBe(403);
    expect((await noCsrf.json()).error.code).toBe("csrf_failed");

    mocks.getCurrentUser.mockResolvedValueOnce(null);
    const unauth = await POST(makeRequest(VALID_BODY));
    expect(unauth.status).toBe(401);
    expect((await unauth.json()).error.code).toBe("unauthenticated");

    mocks.getCurrentUser.mockResolvedValueOnce({
      id: "demo-user",
      email: null,
      name: "Demo",
      isDemo: true,
    });
    const demo = await POST(makeRequest(VALID_BODY));
    expect(demo.status).toBe(403);
    expect((await demo.json()).error.code).toBe("demo_mode");
    expect(mocks.createSupabaseServiceRoleClient).not.toHaveBeenCalled();
  });

  it("requires JSON, enforces the 256 KB cap and validates strictly", async () => {
    const wrongType = await POST(
      makeRequest(VALID_BODY, { contentType: "text/plain" }),
    );
    expect(wrongType.status).toBe(415);

    const declared = await POST(
      makeRequest(VALID_BODY, {
        headers: { "Content-Length": String(MAX_AI_RAW_BODY_BYTES + 1) },
      }),
    );
    expect(declared.status).toBe(413);
    expect((await declared.json()).error.code).toBe("payload_too_large");

    const actual = await POST(
      makeRequest(VALID_BODY, {
        rawBody: JSON.stringify({
          ...VALID_BODY,
          text: "x".repeat(MAX_AI_RAW_BODY_BYTES + 10),
        }),
      }),
    );
    expect(actual.status).toBe(413);

    const badJson = await POST(makeRequest({}, { rawBody: "{" }));
    expect(badJson.status).toBe(400);
    expect((await badJson.json()).error.code).toBe("invalid_request");

    const invalidBodies: unknown[] = [
      { ...VALID_BODY, kind: "other" },
      { ...VALID_BODY, model: "" },
      { ...VALID_BODY, model: "m".repeat(121) },
      { ...VALID_BODY, text: "x".repeat(100_001) },
      { ...VALID_BODY, extra: true },
      { ...VALID_BODY, userId: "forged" },
    ];
    for (const body of invalidBodies) {
      const response = await POST(makeRequest(body));
      expect(response.status).toBe(400);
      expect((await response.json()).error.code).toBe("invalid_request");
    }
    expect(mocks.createSupabaseServiceRoleClient).not.toHaveBeenCalled();
  });

  it("inserts only allowed columns with the authenticated user id and returns 201", async () => {
    const { admin, inserted } = mockAdmin({ id: "raw-9" });
    mocks.createSupabaseServiceRoleClient.mockReturnValue(admin);
    const response = await POST(makeRequest(VALID_BODY));
    expect(response.status).toBe(201);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.json()).toEqual({ id: "raw-9" });
    expect(inserted).toEqual([
      {
        user_id: "user-1",
        kind: "marking",
        raw_output: "raw provider output",
      },
    ]);
    expect(inserted[0]).not.toHaveProperty("model");
  });

  it("returns 503 without service-role credentials and generic 500 on insert failure", async () => {
    mocks.createSupabaseServiceRoleClient.mockReturnValueOnce(null);
    const noAdmin = await POST(makeRequest(VALID_BODY));
    expect(noAdmin.status).toBe(503);
    expect((await noAdmin.json()).error.code).toBe("service_role_not_configured");

    const { admin } = mockAdmin({ insertError: true });
    mocks.createSupabaseServiceRoleClient.mockReturnValueOnce(admin);
    const failed = await POST(makeRequest(VALID_BODY));
    expect(failed.status).toBe(500);
    const data = await failed.json();
    expect(data.error.code).toBe("internal_error");
    expect(JSON.stringify(data)).not.toContain("secret insert detail");
    expect(JSON.stringify(data)).not.toContain("raw provider output");
  });

  it("rate limits repeated saves per user", async () => {
    for (let index = 0; index < 30; index += 1) {
      expect((await POST(makeRequest(VALID_BODY))).status).toBe(201);
    }
    const limited = await POST(makeRequest(VALID_BODY));
    expect(limited.status).toBe(429);
    expect(limited.headers.get("retry-after")).toBeTruthy();
    expect((await limited.json()).error.code).toBe("rate_limit");
  });
});
