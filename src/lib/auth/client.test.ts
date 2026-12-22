import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  createSupabaseBrowserClient: vi.fn(),
}));

vi.mock("@/lib/database/hosted/client", () => ({
  createSupabaseBrowserClient: mocks.createSupabaseBrowserClient,
}));

import {
  clearDemoMarker,
  enterDemoMode,
  requestPasswordReset,
  resendVerification,
  signInAsDemo,
  signInWithGoogle,
  signInWithMagicLink,
  signInWithPassword,
  signOut,
  signUpWithPassword,
  updatePassword,
} from "./client";

const validSignUp = {
  name: "Alex",
  email: "alex@example.com",
  password: "correct-horse",
  dateOfBirth: "2000-01-01",
  acceptTerms: true,
};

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

function authClient(overrides: Partial<Record<string, unknown>> = {}) {
  const auth = {
    signInWithPassword: vi.fn().mockResolvedValue({ error: null }),
    signInWithOtp: vi.fn().mockResolvedValue({ error: null }),
    signUp: vi.fn().mockResolvedValue({ data: { session: null }, error: null }),
    resetPasswordForEmail: vi.fn().mockResolvedValue({ error: null }),
    updateUser: vi.fn().mockResolvedValue({ error: null }),
    resend: vi.fn().mockResolvedValue({ error: null }),
    signInWithOAuth: vi.fn().mockResolvedValue({ error: null }),
    signOut: vi.fn().mockResolvedValue({ error: null }),
    ...overrides,
  };
  return { auth };
}

describe("auth client helpers in demo mode", () => {
  it("never fakes hosted success and reports demo mode", async () => {
    expect(await signInWithPassword({ email: "a@b.co", password: "password1" })).toMatchObject({
      ok: false,
      code: "demo_mode",
      demo: true,
    });
    expect(await signInWithPassword({ email: "bad", password: "" })).toMatchObject({
      ok: false,
      code: "invalid_input",
    });
    expect(await signInWithMagicLink("a@b.co")).toMatchObject({
      ok: false,
      code: "demo_mode",
    });
    expect(await signInWithMagicLink("bad")).toMatchObject({ ok: false, code: "invalid_input" });
    expect(await signUpWithPassword(validSignUp)).toMatchObject({
      ok: false,
      code: "demo_mode",
    });
    expect(await signUpWithPassword({ ...validSignUp, acceptTerms: false })).toMatchObject({
      ok: false,
      code: "invalid_input",
    });
    expect(await requestPasswordReset("a@b.co")).toMatchObject({
      ok: false,
      code: "demo_mode",
    });
    expect(await requestPasswordReset("bad")).toMatchObject({ ok: false, code: "invalid_input" });
    expect(await updatePassword("password1", "password1")).toMatchObject({
      ok: false,
      code: "demo_mode",
    });
    expect(await updatePassword("password1", "mismatch")).toMatchObject({
      ok: false,
      code: "invalid_input",
    });
    expect(await resendVerification("a@b.co")).toMatchObject({
      ok: false,
      code: "demo_mode",
    });
    expect(await resendVerification("bad")).toMatchObject({ ok: false, code: "invalid_input" });
    expect(await signInWithGoogle()).toMatchObject({ ok: false, code: "demo_mode" });
    expect(mocks.createSupabaseBrowserClient).not.toHaveBeenCalled();
  });

  it("supports local demo marker and sign-out safely without browser globals", async () => {
    expect(() => enterDemoMode()).not.toThrow();
    expect(() => clearDemoMarker()).not.toThrow();
    expect(await signInAsDemo()).toEqual({ ok: true, demo: true });
    await expect(signOut()).resolves.toBeUndefined();
    expect(mocks.createSupabaseBrowserClient).toHaveBeenCalled();
  });
});

describe("auth client helpers in configured mode", () => {
  beforeEach(() => {
    configureSupabase();
  });

  it("signs in with password and maps errors", async () => {
    const client = authClient();
    mocks.createSupabaseBrowserClient.mockReturnValue(client);
    expect(await signInWithPassword({ email: "a@b.co", password: "password1" })).toEqual({
      ok: true,
    });
    expect(client.auth.signInWithPassword).toHaveBeenCalledWith({
      email: "a@b.co",
      password: "password1",
    });

    client.auth.signInWithPassword.mockResolvedValueOnce({
      error: { message: "Invalid login credentials" },
    });
    expect(await signInWithPassword({ email: "a@b.co", password: "wrong" })).toEqual({
      ok: false,
      code: "auth_error",
      message: "That email and password don't match an account.",
    });

    mocks.createSupabaseBrowserClient.mockReturnValueOnce(null);
    expect(await signInWithPassword({ email: "a@b.co", password: "password1" })).toMatchObject({
      code: "demo_mode",
    });
  });

  it("sends magic links", async () => {
    const client = authClient();
    mocks.createSupabaseBrowserClient.mockReturnValue(client);
    expect(await signInWithMagicLink("a@b.co")).toMatchObject({ ok: true });
    expect(client.auth.signInWithOtp).toHaveBeenCalledWith({
      email: "a@b.co",
      options: { emailRedirectTo: "/auth/callback?next=%2Ftoday" },
    });

    client.auth.signInWithOtp.mockResolvedValueOnce({ error: { message: "rate limit" } });
    expect(await signInWithMagicLink("a@b.co")).toMatchObject({
      ok: false,
      code: "auth_error",
    });

    mocks.createSupabaseBrowserClient.mockReturnValueOnce(null);
    expect(await signInWithMagicLink("a@b.co")).toMatchObject({ code: "demo_mode" });
  });

  it("signs up with guardian/terms metadata and reports verification state", async () => {
    const client = authClient();
    mocks.createSupabaseBrowserClient.mockReturnValue(client);
    const result = await signUpWithPassword(validSignUp);
    expect(result).toMatchObject({ ok: true, needsVerification: true });
    expect(client.auth.signUp).toHaveBeenCalledWith({
      email: "alex@example.com",
      password: "correct-horse",
      options: {
        emailRedirectTo: "/auth/callback?next=%2Ftoday",
        data: {
          name: "Alex",
          date_of_birth: "2000-01-01",
          guardian_email: null,
          guardian_consent: false,
        },
      },
    });

    client.auth.signUp.mockResolvedValueOnce({
      data: { session: { access_token: "x" } },
      error: null,
    });
    expect(await signUpWithPassword(validSignUp)).toMatchObject({
      ok: true,
      needsVerification: false,
    });

    client.auth.signUp.mockResolvedValueOnce({
      data: { session: null },
      error: { message: "User already registered" },
    });
    expect(await signUpWithPassword(validSignUp)).toMatchObject({ ok: false, code: "auth_error" });

    mocks.createSupabaseBrowserClient.mockReturnValueOnce(null);
    expect(await signUpWithPassword(validSignUp)).toMatchObject({ code: "demo_mode" });
  });

  it("handles password reset and update flows", async () => {
    const client = authClient();
    mocks.createSupabaseBrowserClient.mockReturnValue(client);

    expect(await requestPasswordReset("a@b.co")).toMatchObject({ ok: true });
    expect(client.auth.resetPasswordForEmail).toHaveBeenCalledWith("a@b.co", {
      redirectTo: "/auth/callback?next=%2Freset-password",
    });
    client.auth.resetPasswordForEmail.mockResolvedValueOnce({ error: { message: "boom" } });
    expect(await requestPasswordReset("a@b.co")).toMatchObject({ ok: false, code: "auth_error" });
    mocks.createSupabaseBrowserClient.mockReturnValueOnce(null);
    expect(await requestPasswordReset("a@b.co")).toMatchObject({ code: "demo_mode" });

    expect(await updatePassword("password1", "password1")).toMatchObject({ ok: true });
    expect(client.auth.updateUser).toHaveBeenCalledWith({ password: "password1" });
    client.auth.updateUser.mockResolvedValueOnce({ error: { message: "weak password" } });
    expect(await updatePassword("password1", "password1")).toMatchObject({
      ok: false,
      code: "auth_error",
    });
    mocks.createSupabaseBrowserClient.mockReturnValueOnce(null);
    expect(await updatePassword("password1", "password1")).toMatchObject({ code: "demo_mode" });
  });

  it("forwards captcha tokens when provided and omits them when absent or blank", async () => {
    const client = authClient();
    mocks.createSupabaseBrowserClient.mockReturnValue(client);

    await signInWithPassword({
      email: "a@b.co",
      password: "password1",
      captchaToken: "  token-sign-in  ",
    });
    expect(client.auth.signInWithPassword).toHaveBeenLastCalledWith({
      email: "a@b.co",
      password: "password1",
      options: { captchaToken: "token-sign-in" },
    });

    await signInWithMagicLink("a@b.co", "/today", "token-magic");
    expect(client.auth.signInWithOtp).toHaveBeenLastCalledWith({
      email: "a@b.co",
      options: {
        emailRedirectTo: "/auth/callback?next=%2Ftoday",
        captchaToken: "token-magic",
      },
    });

    await signUpWithPassword({ ...validSignUp, captchaToken: "token-signup" });
    expect(client.auth.signUp).toHaveBeenLastCalledWith({
      email: "alex@example.com",
      password: "correct-horse",
      options: {
        emailRedirectTo: "/auth/callback?next=%2Ftoday",
        data: {
          name: "Alex",
          date_of_birth: "2000-01-01",
          guardian_email: null,
          guardian_consent: false,
        },
        captchaToken: "token-signup",
      },
    });

    await requestPasswordReset("a@b.co", "token-reset");
    expect(client.auth.resetPasswordForEmail).toHaveBeenLastCalledWith("a@b.co", {
      redirectTo: "/auth/callback?next=%2Freset-password",
      captchaToken: "token-reset",
    });

    await signInWithPassword({
      email: "a@b.co",
      password: "password1",
      captchaToken: "   ",
    });
    expect(client.auth.signInWithPassword).toHaveBeenLastCalledWith({
      email: "a@b.co",
      password: "password1",
    });

    await signInWithMagicLink("a@b.co", "/today", "");
    expect(client.auth.signInWithOtp).toHaveBeenLastCalledWith({
      email: "a@b.co",
      options: { emailRedirectTo: "/auth/callback?next=%2Ftoday" },
    });

    await signUpWithPassword({ ...validSignUp, captchaToken: "" });
    expect(client.auth.signUp).toHaveBeenLastCalledWith({
      email: "alex@example.com",
      password: "correct-horse",
      options: {
        emailRedirectTo: "/auth/callback?next=%2Ftoday",
        data: {
          name: "Alex",
          date_of_birth: "2000-01-01",
          guardian_email: null,
          guardian_consent: false,
        },
      },
    });

    await requestPasswordReset("a@b.co");
    expect(client.auth.resetPasswordForEmail).toHaveBeenLastCalledWith("a@b.co", {
      redirectTo: "/auth/callback?next=%2Freset-password",
    });
  });

  it("resends verification, starts Google OAuth, and signs out", async () => {
    const client = authClient();
    mocks.createSupabaseBrowserClient.mockReturnValue(client);

    expect(await resendVerification("a@b.co")).toMatchObject({ ok: true });
    expect(client.auth.resend).toHaveBeenCalledWith({
      type: "signup",
      email: "a@b.co",
      options: { emailRedirectTo: "/auth/callback?next=%2Ftoday" },
    });
    client.auth.resend.mockResolvedValueOnce({ error: { message: "rate limit" } });
    expect(await resendVerification("a@b.co")).toMatchObject({ ok: false, code: "auth_error" });
    mocks.createSupabaseBrowserClient.mockReturnValueOnce(null);
    expect(await resendVerification("a@b.co")).toMatchObject({ code: "demo_mode" });

    expect(await signInWithGoogle()).toEqual({ ok: true });
    expect(client.auth.signInWithOAuth).toHaveBeenCalledWith({
      provider: "google",
      options: { redirectTo: "/auth/callback?next=%2Ftoday" },
    });
    client.auth.signInWithOAuth.mockResolvedValueOnce({
      error: { message: "Provider is not enabled" },
    });
    expect(await signInWithGoogle()).toMatchObject({ ok: false, code: "auth_error" });
    mocks.createSupabaseBrowserClient.mockReturnValueOnce(null);
    expect(await signInWithGoogle()).toMatchObject({ code: "demo_mode" });

    await signOut();
    expect(client.auth.signOut).toHaveBeenCalled();

    client.auth.signOut.mockRejectedValueOnce(new Error("offline"));
    await expect(signOut()).resolves.toBeUndefined();
  });
});
