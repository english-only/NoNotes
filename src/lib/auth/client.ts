"use client";

import { createSupabaseBrowserClient } from "@/lib/database/hosted/client";
import { isSupabaseConfigured } from "@/lib/auth/config";
import { describeAuthError } from "@/lib/auth/messages";
import {
  forgotPasswordSchema,
  magicLinkSchema,
  resetPasswordSchema,
  signInSchema,
  signUpSchema,
  verifyEmailSchema,
  safeRedirectPath,
  type SignUpInput,
} from "@/lib/auth/validation";

export const DEMO_MARKER_KEY = "manan:demo-mode";

export type AuthActionResult =
  | { ok: true; demo?: boolean; needsVerification?: boolean; message?: string }
  | { ok: false; code: string; message: string; demo?: boolean };

const NOT_CONFIGURED_MESSAGE =
  "Hosted accounts aren't configured on this deployment (demo mode), so nothing was sent or saved. Use “Continue in demo mode” to open the local workspace.";

function callbackUrl(next: string): string {
  const path = safeRedirectPath(next);
  if (typeof window === "undefined") return `/auth/callback?next=${encodeURIComponent(path)}`;
  return `${window.location.origin}/auth/callback?next=${encodeURIComponent(path)}`;
}

function normalizeCaptchaToken(token: string | undefined): string | undefined {
  const trimmed = token?.trim();
  return trimmed ? trimmed : undefined;
}

function markDemoMode() {
  try {
    if (typeof window !== "undefined") {
      window.localStorage.setItem(DEMO_MARKER_KEY, "1");
    }
  } catch {
    // Storage can be unavailable (private mode); demo mode still works.
  }
}

export function clearDemoMarker(): void {
  try {
    if (typeof window !== "undefined") {
      window.localStorage.removeItem(DEMO_MARKER_KEY);
    }
  } catch {
    // ignore
  }
}

/** Enter the local demo workspace without creating an account. */
export function enterDemoMode(): void {
  markDemoMode();
}

/** Alias for forms that offer a explicit demo path. */
export async function signInAsDemo(): Promise<AuthActionResult> {
  enterDemoMode();
  return { ok: true, demo: true };
}

export async function signOut(): Promise<void> {
  const supabase = createSupabaseBrowserClient();
  if (supabase) {
    try {
      await supabase.auth.signOut();
    } catch {
      // Signing out locally still clears the browser state below.
    }
  }
  clearDemoMarker();
  // SPEC §16.5: clear caches on sign-out (never leave private data cached).
  try {
    if (typeof caches !== "undefined") {
      const names = await caches.keys();
      await Promise.all(names.map((name) => caches.delete(name)));
    }
  } catch {
    // Cache API can be unavailable; ignore.
  }
}

export async function signInWithPassword(input: {
  email: string;
  password: string;
  captchaToken?: string;
}): Promise<AuthActionResult> {
  const parsed = signInSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      code: "invalid_input",
      message: parsed.error.issues[0]?.message ?? "Check the form and try again.",
    };
  }
  if (!isSupabaseConfigured()) {
    return { ok: false, code: "demo_mode", message: NOT_CONFIGURED_MESSAGE, demo: true };
  }
  const supabase = createSupabaseBrowserClient();
  if (!supabase) {
    return { ok: false, code: "demo_mode", message: NOT_CONFIGURED_MESSAGE, demo: true };
  }
  const captchaToken = normalizeCaptchaToken(input.captchaToken);
  const { error } = await supabase.auth.signInWithPassword({
    ...parsed.data,
    ...(captchaToken ? { options: { captchaToken } } : {}),
  });
  if (error) {
    return {
      ok: false,
      code: "auth_error",
      message: describeAuthError(error.message),
    };
  }
  return { ok: true };
}

export async function signInWithMagicLink(
  email: string,
  next = "/today",
  captchaTokenInput?: string,
): Promise<AuthActionResult> {
  const parsed = magicLinkSchema.safeParse({ email });
  if (!parsed.success) {
    return {
      ok: false,
      code: "invalid_input",
      message: parsed.error.issues[0]?.message ?? "Enter a valid email address.",
    };
  }
  if (!isSupabaseConfigured()) {
    return { ok: false, code: "demo_mode", message: NOT_CONFIGURED_MESSAGE, demo: true };
  }
  const supabase = createSupabaseBrowserClient();
  if (!supabase) {
    return { ok: false, code: "demo_mode", message: NOT_CONFIGURED_MESSAGE, demo: true };
  }
  const captchaToken = normalizeCaptchaToken(captchaTokenInput);
  const { error } = await supabase.auth.signInWithOtp({
    email: parsed.data.email,
    options: {
      emailRedirectTo: callbackUrl(next),
      ...(captchaToken ? { captchaToken } : {}),
    },
  });
  if (error) {
    return { ok: false, code: "auth_error", message: describeAuthError(error.message) };
  }
  return {
    ok: true,
    message: "Check your inbox for a sign-in link. It expires shortly.",
  };
}

export async function signUpWithPassword(
  input: SignUpInput & { captchaToken?: string },
): Promise<AuthActionResult> {
  const parsed = signUpSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      code: "invalid_input",
      message: parsed.error.issues[0]?.message ?? "Check the form and try again.",
    };
  }
  if (!isSupabaseConfigured()) {
    return { ok: false, code: "demo_mode", message: NOT_CONFIGURED_MESSAGE, demo: true };
  }
  const supabase = createSupabaseBrowserClient();
  if (!supabase) {
    return { ok: false, code: "demo_mode", message: NOT_CONFIGURED_MESSAGE, demo: true };
  }
  const captchaToken = normalizeCaptchaToken(input.captchaToken);
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      emailRedirectTo: callbackUrl("/today"),
      data: {
        name: parsed.data.name,
        date_of_birth: parsed.data.dateOfBirth,
        guardian_email: parsed.data.guardianEmail || null,
        guardian_consent: parsed.data.guardianConsent === true,
      },
      ...(captchaToken ? { captchaToken } : {}),
    },
  });
  if (error) {
    return { ok: false, code: "auth_error", message: describeAuthError(error.message) };
  }
  const needsVerification = !data.session;
  return {
    ok: true,
    needsVerification,
    message: needsVerification
      ? "Check your inbox to confirm your email address, then sign in."
      : "Your account is ready.",
  };
}

export async function requestPasswordReset(
  email: string,
  captchaTokenInput?: string,
): Promise<AuthActionResult> {
  const parsed = forgotPasswordSchema.safeParse({ email });
  if (!parsed.success) {
    return {
      ok: false,
      code: "invalid_input",
      message: parsed.error.issues[0]?.message ?? "Enter a valid email address.",
    };
  }
  if (!isSupabaseConfigured()) {
    return { ok: false, code: "demo_mode", message: NOT_CONFIGURED_MESSAGE, demo: true };
  }
  const supabase = createSupabaseBrowserClient();
  if (!supabase) {
    return { ok: false, code: "demo_mode", message: NOT_CONFIGURED_MESSAGE, demo: true };
  }
  const captchaToken = normalizeCaptchaToken(captchaTokenInput);
  const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: callbackUrl("/reset-password"),
    ...(captchaToken ? { captchaToken } : {}),
  });
  if (error) {
    return { ok: false, code: "auth_error", message: describeAuthError(error.message) };
  }
  return {
    ok: true,
    message:
      "If an account exists for that email, a password reset link is on its way. Check your inbox.",
  };
}

export async function updatePassword(
  password: string,
  confirmPassword: string,
): Promise<AuthActionResult> {
  const parsed = resetPasswordSchema.safeParse({ password, confirmPassword });
  if (!parsed.success) {
    return {
      ok: false,
      code: "invalid_input",
      message: parsed.error.issues[0]?.message ?? "Check the form and try again.",
    };
  }
  if (!isSupabaseConfigured()) {
    return { ok: false, code: "demo_mode", message: NOT_CONFIGURED_MESSAGE, demo: true };
  }
  const supabase = createSupabaseBrowserClient();
  if (!supabase) {
    return { ok: false, code: "demo_mode", message: NOT_CONFIGURED_MESSAGE, demo: true };
  }
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) {
    return { ok: false, code: "auth_error", message: describeAuthError(error.message) };
  }
  return { ok: true, message: "Your password has been updated. You can sign in now." };
}

export async function resendVerification(email: string): Promise<AuthActionResult> {
  const parsed = verifyEmailSchema.safeParse({ email });
  if (!parsed.success) {
    return {
      ok: false,
      code: "invalid_input",
      message: parsed.error.issues[0]?.message ?? "Enter a valid email address.",
    };
  }
  if (!isSupabaseConfigured()) {
    return { ok: false, code: "demo_mode", message: NOT_CONFIGURED_MESSAGE, demo: true };
  }
  const supabase = createSupabaseBrowserClient();
  if (!supabase) {
    return { ok: false, code: "demo_mode", message: NOT_CONFIGURED_MESSAGE, demo: true };
  }
  const { error } = await supabase.auth.resend({
    type: "signup",
    email: parsed.data.email,
    options: { emailRedirectTo: callbackUrl("/today") },
  });
  if (error) {
    return { ok: false, code: "auth_error", message: describeAuthError(error.message) };
  }
  return {
    ok: true,
    message: "If that address still needs confirmation, we've sent another link.",
  };
}

export async function signInWithGoogle(next = "/today"): Promise<AuthActionResult> {
  if (!isSupabaseConfigured()) {
    return { ok: false, code: "demo_mode", message: NOT_CONFIGURED_MESSAGE, demo: true };
  }
  const supabase = createSupabaseBrowserClient();
  if (!supabase) {
    return { ok: false, code: "demo_mode", message: NOT_CONFIGURED_MESSAGE, demo: true };
  }
  const { error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: callbackUrl(next) },
  });
  if (error) {
    return { ok: false, code: "auth_error", message: describeAuthError(error.message) };
  }
  return { ok: true };
}
