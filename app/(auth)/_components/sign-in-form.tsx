"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  signInWithMagicLink,
  signInWithPassword,
} from "@/lib/auth/client";
import { isCaptchaEnabled } from "@/lib/auth/captcha";
import { isSupabaseConfigured } from "@/lib/auth/config";
import { magicLinkSchema, safeRedirectPath, signInSchema } from "@/lib/auth/validation";

import { CaptchaField } from "./captcha-field";
import { DemoModeBanner } from "./demo-mode-banner";
import { Field, FormNotice, type NoticeTone } from "./form-feedback";
import { GoogleButton } from "./google-button";

const INITIAL_ERRORS: Record<string, string> = {
  auth_not_configured:
    "Hosted accounts aren't configured on this deployment. Use demo mode from the workspace instead.",
  callback_failed:
    "That sign-in link didn't work or has expired. Request a new link and try again.",
  missing_code: "That link was incomplete. Request a new sign-in link.",
};

function formatErrors(issues: Array<{ path: PropertyKey[]; message: string }>) {
  const errors: Record<string, string> = {};
  for (const issue of issues) {
    const key = String(issue.path[0] ?? "form");
    if (!errors[key]) errors[key] = issue.message;
  }
  return errors;
}

export function SignInForm({
  initialError,
  next = "/today",
}: {
  initialError?: string;
  next?: string;
}) {
  const router = useRouter();
  const configured = isSupabaseConfigured();
  const captchaEnabled = isCaptchaEnabled();
  const destination = safeRedirectPath(next, "/today");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState<{ tone: NoticeTone; message: string } | null>(() =>
    initialError
      ? {
          tone: "error",
          message:
            INITIAL_ERRORS[initialError] ??
            "We couldn't complete that sign-in. Try again.",
        }
      : null,
  );
  const [pending, setPending] = useState(false);
  const [magicPending, setMagicPending] = useState(false);
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const captchaMissing = captchaEnabled && !captchaToken;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setNotice(null);
    if (captchaMissing) {
      setNotice({ tone: "error", message: "Complete the human check to continue." });
      return;
    }
    const parsed = signInSchema.safeParse({ email, password });
    if (!parsed.success) {
      setFieldErrors(formatErrors(parsed.error.issues));
      return;
    }
    setFieldErrors({});
    setPending(true);
    try {
      const result = await signInWithPassword({
        ...parsed.data,
        captchaToken: captchaToken ?? undefined,
      });
      if (!result.ok) {
        setNotice({ tone: result.demo ? "info" : "error", message: result.message });
        return;
      }
      router.push(destination);
      router.refresh();
    } finally {
      setPending(false);
    }
  }

  async function handleMagicLink() {
    setNotice(null);
    if (captchaMissing) {
      setNotice({ tone: "error", message: "Complete the human check to continue." });
      return;
    }
    const parsed = magicLinkSchema.safeParse({ email });
    if (!parsed.success) {
      setFieldErrors((current) => ({
        ...current,
        email: parsed.error.issues[0]?.message ?? "Enter a valid email address.",
      }));
      return;
    }
    setFieldErrors({});
    setMagicPending(true);
    try {
      const result = await signInWithMagicLink(
        parsed.data.email,
        destination,
        captchaToken ?? undefined,
      );
      if (!result.ok) {
        setNotice({ tone: result.demo ? "info" : "error", message: result.message });
        return;
      }
      setNotice({
        tone: "success",
        message: result.message ?? "Check your inbox for a sign-in link.",
      });
    } finally {
      setMagicPending(false);
    }
  }

  return (
    <div className="space-y-6">
      <header className="space-y-2">
        <h1 className="font-heading text-3xl leading-tight tracking-tight text-ink sm:text-4xl">
          Welcome back
        </h1>
        <p className="text-sm leading-relaxed text-muted-foreground">
          Sign in to pick up your courses, notes and review queue.
        </p>
      </header>

      {!configured ? <DemoModeBanner /> : null}

      <form className="space-y-4" noValidate onSubmit={handleSubmit}>
        {notice ? (
          <FormNotice tone={notice.tone}>{notice.message}</FormNotice>
        ) : null}

        <Field id="email" label="Email" error={fieldErrors.email}>
          <Input
            id="email"
            name="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            spellCheck={false}
            className="h-11 text-base"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            aria-invalid={fieldErrors.email ? true : undefined}
            aria-describedby={fieldErrors.email ? "email-error" : undefined}
          />
        </Field>

        <div className="space-y-1.5">
          <div className="flex items-baseline justify-between gap-2">
            <label htmlFor="password" className="block text-sm font-medium text-ink">
              Password
            </label>
            <Link
              href="/forgot-password"
              className="rounded text-xs text-primary underline-offset-4 hover:underline"
            >
              Forgot password?
            </Link>
          </div>
          <Input
            id="password"
            name="password"
            type="password"
            autoComplete="current-password"
            className="h-11 text-base"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            aria-invalid={fieldErrors.password ? true : undefined}
            aria-describedby={fieldErrors.password ? "password-error" : undefined}
          />
          {fieldErrors.password ? (
            <p id="password-error" className="text-sm text-destructive" role="alert">
              {fieldErrors.password}
            </p>
          ) : null}
        </div>

        {captchaEnabled ? (
          <div className="space-y-1.5">
            <CaptchaField onTokenChange={setCaptchaToken} />
            {captchaMissing ? (
              <p id="captcha-hint" className="text-xs leading-relaxed text-muted-foreground">
                Complete the human check to continue.
              </p>
            ) : null}
          </div>
        ) : null}

        <Button
          type="submit"
          className="h-11 w-full"
          loading={pending}
          disabled={magicPending || captchaMissing}
          aria-describedby={captchaMissing ? "captcha-hint" : undefined}
        >
          Sign in
        </Button>

        <Button
          type="button"
          variant="outline"
          className="h-11 w-full rounded-lg bg-card text-foreground"
          loading={magicPending}
          disabled={pending || captchaMissing}
          aria-describedby={captchaMissing ? "captcha-hint" : undefined}
          onClick={handleMagicLink}
        >
          Email me a sign-in link
        </Button>
      </form>

      <div className="flex items-center gap-3 text-xs text-muted-foreground" aria-hidden="true">
        <span className="h-px flex-1 bg-border" />
        or
        <span className="h-px flex-1 bg-border" />
      </div>

      <GoogleButton
        onMessage={(message, tone) => setNotice({ tone, message })}
      />

      <p className="text-center text-sm text-muted-foreground">
        New to Manan?{" "}
        <Link href="/sign-up" className="font-medium text-primary underline-offset-4 hover:underline">
          Create an account
        </Link>
      </p>
    </div>
  );
}
