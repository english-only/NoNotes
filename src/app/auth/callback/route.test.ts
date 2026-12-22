import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  createSupabaseServerClient: vi.fn(),
}));

vi.mock("@/lib/database/hosted/server", () => ({
  createSupabaseServerClient: mocks.createSupabaseServerClient,
}));

import { GET } from "./route";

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

describe("GET /auth/callback", () => {
  it("redirects to sign-in when auth is unconfigured", async () => {
    const response = await GET(new Request("http://localhost/auth/callback?code=abc"));
    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe(
      "http://localhost/sign-in?error=auth_not_configured",
    );
  });

  it("redirects to sign-in when provider reports an error", async () => {
    configureSupabase();
    const response = await GET(
      new Request("http://localhost/auth/callback?error=access_denied"),
    );
    expect(response.headers.get("location")).toBe(
      "http://localhost/sign-in?error=callback_failed",
    );
  });

  it("rejects a missing code or token hash", async () => {
    configureSupabase();
    mocks.createSupabaseServerClient.mockResolvedValue({
      auth: { exchangeCodeForSession: vi.fn(), verifyOtp: vi.fn() },
    });
    const response = await GET(new Request("http://localhost/auth/callback"));
    expect(response.headers.get("location")).toBe(
      "http://localhost/sign-in?error=missing_code",
    );
  });

  it("exchanges a PKCE code and redirects only to a safe relative path", async () => {
    configureSupabase();
    const exchangeCodeForSession = vi.fn().mockResolvedValue({ error: null });
    mocks.createSupabaseServerClient.mockResolvedValue({
      auth: { exchangeCodeForSession, verifyOtp: vi.fn() },
    });

    const ok = await GET(
      new Request("http://localhost/auth/callback?code=abc&next=%2Freset-password"),
    );
    expect(exchangeCodeForSession).toHaveBeenCalledWith("abc");
    expect(ok.headers.get("location")).toBe("http://localhost/reset-password");

    const unsafe = await GET(
      new Request("http://localhost/auth/callback?code=abc&next=%2F%2Fevil.example"),
    );
    expect(unsafe.headers.get("location")).toBe("http://localhost/today");
  });

  it("handles token_hash OTP links and exchange failures", async () => {
    configureSupabase();
    const verifyOtp = vi.fn().mockResolvedValue({ error: null });
    mocks.createSupabaseServerClient.mockResolvedValue({
      auth: { exchangeCodeForSession: vi.fn(), verifyOtp },
    });

    const ok = await GET(
      new Request(
        "http://localhost/auth/callback?token_hash=hash_123&type=magiclink&next=%2Ftoday",
      ),
    );
    expect(verifyOtp).toHaveBeenCalledWith({ token_hash: "hash_123", type: "magiclink" });
    expect(ok.headers.get("location")).toBe("http://localhost/today");

    const badType = await GET(
      new Request("http://localhost/auth/callback?token_hash=h&type=evil"),
    );
    expect(badType.headers.get("location")).toBe(
      "http://localhost/sign-in?error=missing_code",
    );

    mocks.createSupabaseServerClient.mockResolvedValue({
      auth: {
        exchangeCodeForSession: vi.fn().mockResolvedValue({ error: { message: "expired" } }),
        verifyOtp: vi.fn(),
      },
    });
    const failed = await GET(new Request("http://localhost/auth/callback?code=expired"));
    expect(failed.headers.get("location")).toBe(
      "http://localhost/sign-in?error=callback_failed",
    );
  });
});
