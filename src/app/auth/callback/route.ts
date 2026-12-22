import { NextResponse } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";

import { isSupabaseConfigured } from "@/lib/auth/config";
import { safeRedirectPath } from "@/lib/auth/validation";
import { createSupabaseServerClient } from "@/lib/database/hosted/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ALLOWED_OTP_TYPES = new Set<EmailOtpType>([
  "signup",
  "magiclink",
  "recovery",
  "invite",
  "email_change",
  "email",
]);

function failureRedirect(request: Request, code: string) {
  const target = new URL("/sign-in", request.url);
  target.searchParams.set("error", code);
  return NextResponse.redirect(target);
}

/**
 * PKCE / email-link callback. Exchanges a code or token_hash for a session and
 * redirects only to a same-origin relative path.
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const next = safeRedirectPath(url.searchParams.get("next"), "/today");

  if (url.searchParams.get("error") || url.searchParams.get("error_description")) {
    return failureRedirect(request, "callback_failed");
  }

  if (!isSupabaseConfigured()) {
    return failureRedirect(request, "auth_not_configured");
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return failureRedirect(request, "auth_not_configured");
  }

  const code = url.searchParams.get("code");
  const tokenHash = url.searchParams.get("token_hash");
  const rawType = url.searchParams.get("type");
  const type =
    rawType && ALLOWED_OTP_TYPES.has(rawType as EmailOtpType)
      ? (rawType as EmailOtpType)
      : null;

  try {
    if (code) {
      const { error } = await supabase.auth.exchangeCodeForSession(code);
      if (error) return failureRedirect(request, "callback_failed");
    } else if (tokenHash && type) {
      const { error } = await supabase.auth.verifyOtp({
        token_hash: tokenHash,
        type,
      });
      if (error) return failureRedirect(request, "callback_failed");
    } else {
      return failureRedirect(request, "missing_code");
    }
  } catch {
    return failureRedirect(request, "callback_failed");
  }

  return NextResponse.redirect(new URL(next, request.url));
}
