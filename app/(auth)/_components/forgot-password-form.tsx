"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { requestPasswordReset } from "@/lib/auth/client";
import { isCaptchaEnabled } from "@/lib/auth/captcha";
import { isSupabaseConfigured } from "@/lib/auth/config";
import { forgotPasswordSchema } from "@/lib/auth/validation";

import { CaptchaField } from "./captcha-field";
import { DemoModeBanner } from "./demo-mode-banner";
import { Field, FormNotice, type NoticeTone } from "./form-feedback";

export function ForgotPasswordForm() {
  const configured = isSupabaseConfigured();
  const captchaEnabled = isCaptchaEnabled();
  const [email, setEmail] = useState("");
  const [emailError, setEmailError] = useState<string | undefined>();
  const [notice, setNotice] = useState<{ tone: NoticeTone; message: string } | null>(null);
  const [pending, setPending] = useState(false);
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const captchaMissing = captchaEnabled && !captchaToken;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setNotice(null);
    if (captchaMissing) {
      setNotice({ tone: "error", message: "Complete the human check to continue." });
      return;
    }
    const parsed = forgotPasswordSchema.safeParse({ email });
    if (!parsed.success) {
      setEmailError(parsed.error.issues[0]?.message ?? "Enter a valid email address.");
      return;
    }
    setEmailError(undefined);
    setPending(true);
    try {
      const result = await requestPasswordReset(
        parsed.data.email,
        captchaToken ?? undefined,
      );
      if (!result.ok) {
        setNotice({ tone: result.demo ? "info" : "error", message: result.message });
        return;
      }
      setNotice({
        tone: "success",
        message:
          result.message ??
          "If an account exists for that email, a reset link is on its way.",
      });
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="space-y-6">
      <header className="space-y-2">
        <h1 className="font-heading text-3xl leading-tight tracking-tight text-ink sm:text-4xl">
          Reset your password
        </h1>
        <p className="text-sm leading-relaxed text-muted-foreground">
          Enter the email you signed up with and we&apos;ll send a reset link.
        </p>
      </header>

      {!configured ? <DemoModeBanner showContinue={false} /> : null}

      <form className="space-y-4" noValidate onSubmit={handleSubmit}>
        {notice ? <FormNotice tone={notice.tone}>{notice.message}</FormNotice> : null}
        <Field id="forgot-email" label="Email" error={emailError}>
          <Input
            id="forgot-email"
            name="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            spellCheck={false}
            className="h-11 text-base"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            aria-invalid={emailError ? true : undefined}
            aria-describedby={emailError ? "forgot-email-error" : undefined}
          />
        </Field>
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
          disabled={captchaMissing}
          aria-describedby={captchaMissing ? "captcha-hint" : undefined}
        >
          Send reset link
        </Button>
      </form>

      <p className="text-center text-sm text-muted-foreground">
        <Link href="/sign-in" className="font-medium text-primary underline-offset-4 hover:underline">
          Back to sign in
        </Link>
      </p>
    </div>
  );
}
