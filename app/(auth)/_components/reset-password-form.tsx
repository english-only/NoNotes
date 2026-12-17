"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { updatePassword } from "@/lib/auth/client";
import { isSupabaseConfigured } from "@/lib/auth/config";
import { resetPasswordSchema } from "@/lib/auth/validation";

import { DemoModeBanner } from "./demo-mode-banner";
import { Field, FormNotice, type NoticeTone } from "./form-feedback";

function formatErrors(issues: Array<{ path: PropertyKey[]; message: string }>) {
  const errors: Record<string, string> = {};
  for (const issue of issues) {
    const key = String(issue.path[0] ?? "form");
    if (!errors[key]) errors[key] = issue.message;
  }
  return errors;
}

export function ResetPasswordForm() {
  const configured = isSupabaseConfigured();
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState<{ tone: NoticeTone; message: string } | null>(null);
  const [pending, setPending] = useState(false);
  const [updated, setUpdated] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setNotice(null);
    const parsed = resetPasswordSchema.safeParse({ password, confirmPassword });
    if (!parsed.success) {
      setFieldErrors(formatErrors(parsed.error.issues));
      return;
    }
    setFieldErrors({});
    setPending(true);
    try {
      const result = await updatePassword(password, confirmPassword);
      if (!result.ok) {
        setNotice({ tone: result.demo ? "info" : "error", message: result.message });
        return;
      }
      setUpdated(true);
      setNotice({
        tone: "success",
        message: result.message ?? "Your password has been updated.",
      });
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="space-y-6">
      <header className="space-y-2">
        <h1 className="font-heading text-3xl leading-tight tracking-tight text-ink sm:text-4xl">
          Choose a new password
        </h1>
        <p className="text-sm leading-relaxed text-muted-foreground">
          Use at least 8 characters. You&apos;ll be able to sign in with it straight away.
        </p>
      </header>

      {!configured ? <DemoModeBanner showContinue={false} /> : null}

      <form className="space-y-4" noValidate onSubmit={handleSubmit}>
        {notice ? <FormNotice tone={notice.tone}>{notice.message}</FormNotice> : null}

        <Field
          id="new-password"
          label="New password"
          hint="At least 8 characters."
          error={fieldErrors.password}
        >
          <Input
            id="new-password"
            name="password"
            type="password"
            autoComplete="new-password"
            className="h-11 text-base"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            aria-invalid={fieldErrors.password ? true : undefined}
            aria-describedby={
              fieldErrors.password
                ? "new-password-hint new-password-error"
                : "new-password-hint"
            }
          />
        </Field>

        <Field
          id="confirm-password"
          label="Confirm new password"
          error={fieldErrors.confirmPassword}
        >
          <Input
            id="confirm-password"
            name="confirmPassword"
            type="password"
            autoComplete="new-password"
            className="h-11 text-base"
            value={confirmPassword}
            onChange={(event) => setConfirmPassword(event.target.value)}
            aria-invalid={fieldErrors.confirmPassword ? true : undefined}
            aria-describedby={
              fieldErrors.confirmPassword ? "confirm-password-error" : undefined
            }
          />
        </Field>

        <Button type="submit" className="h-11 w-full" loading={pending} disabled={updated}>
          Update password
        </Button>
      </form>

      <p className="text-center text-sm text-muted-foreground">
        {updated ? (
          <Link href="/sign-in" className="font-medium text-primary underline-offset-4 hover:underline">
            Continue to sign in
          </Link>
        ) : (
          <>
            Link expired?{" "}
            <Link
              href="/forgot-password"
              className="font-medium text-primary underline-offset-4 hover:underline"
            >
              Request a new one
            </Link>
          </>
        )}
      </p>
    </div>
  );
}
