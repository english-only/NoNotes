"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { resendVerification } from "@/lib/auth/client";
import { isSupabaseConfigured } from "@/lib/auth/config";
import { verifyEmailSchema } from "@/lib/auth/validation";

import { DemoModeBanner } from "./demo-mode-banner";
import { Field, FormNotice, type NoticeTone } from "./form-feedback";

export function VerifyEmailForm({ initialEmail = "" }: { initialEmail?: string }) {
  const configured = isSupabaseConfigured();
  const [email, setEmail] = useState(initialEmail);
  const [emailError, setEmailError] = useState<string | undefined>();
  const [notice, setNotice] = useState<{ tone: NoticeTone; message: string } | null>(null);
  const [pending, setPending] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setNotice(null);
    const parsed = verifyEmailSchema.safeParse({ email });
    if (!parsed.success) {
      setEmailError(parsed.error.issues[0]?.message ?? "Enter a valid email address.");
      return;
    }
    setEmailError(undefined);
    setPending(true);
    try {
      const result = await resendVerification(parsed.data.email);
      if (!result.ok) {
        setNotice({ tone: result.demo ? "info" : "error", message: result.message });
        return;
      }
      setNotice({
        tone: "success",
        message: result.message ?? "We've sent another confirmation link.",
      });
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="space-y-6">
      <header className="space-y-2">
        <h1 className="font-heading text-3xl leading-tight tracking-tight text-ink sm:text-4xl">
          Check your inbox
        </h1>
        <p className="text-sm leading-relaxed text-muted-foreground">
          Email confirmation is on for Manan accounts. Open the link we sent to
          activate your account, then sign in.
        </p>
      </header>

      {!configured ? <DemoModeBanner /> : null}

      <form className="space-y-4" noValidate onSubmit={handleSubmit}>
        {notice ? <FormNotice tone={notice.tone}>{notice.message}</FormNotice> : null}
        <Field
          id="verify-email"
          label="Email"
          hint="Didn't get it? Check spam, or send a fresh link."
          error={emailError}
        >
          <Input
            id="verify-email"
            name="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            spellCheck={false}
            className="h-11 text-base"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            aria-invalid={emailError ? true : undefined}
            aria-describedby={
              emailError ? "verify-email-hint verify-email-error" : "verify-email-hint"
            }
          />
        </Field>
        <Button type="submit" className="h-11 w-full" loading={pending}>
          Resend confirmation email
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
