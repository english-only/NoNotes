"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { signUpWithPassword } from "@/lib/auth/client";
import { isCaptchaEnabled } from "@/lib/auth/captcha";
import { isSupabaseConfigured } from "@/lib/auth/config";
import { isUnder16, parseDateOnly, signUpSchema } from "@/lib/auth/validation";

import { CaptchaField } from "./captcha-field";
import { DemoModeBanner } from "./demo-mode-banner";
import { Field, FormNotice, type NoticeTone } from "./form-feedback";
import { GoogleButton } from "./google-button";

function formatErrors(issues: Array<{ path: PropertyKey[]; message: string }>) {
  const errors: Record<string, string> = {};
  for (const issue of issues) {
    const key = String(issue.path[0] ?? "form");
    if (!errors[key]) errors[key] = issue.message;
  }
  return errors;
}

const FIELD_TARGETS: Record<string, { id: string; label: string }> = {
  name: { id: "name", label: "Name" },
  email: { id: "signup-email", label: "Email" },
  password: { id: "signup-password", label: "Password" },
  dateOfBirth: { id: "dateOfBirth", label: "Date of birth" },
  guardianEmail: { id: "guardianEmail", label: "Parent or guardian email" },
  guardianConsent: { id: "guardianConsent", label: "Parent or guardian consent" },
  acceptTerms: { id: "acceptTerms", label: "Terms and Privacy Policy" },
};

export function SignUpForm() {
  const router = useRouter();
  const configured = isSupabaseConfigured();
  const captchaEnabled = isCaptchaEnabled();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [dateOfBirth, setDateOfBirth] = useState("");
  const [guardianEmail, setGuardianEmail] = useState("");
  const [guardianConsent, setGuardianConsent] = useState(false);
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState<{ tone: NoticeTone; message: string } | null>(null);
  const [pending, setPending] = useState(false);
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const errorSummaryRef = useRef<HTMLDivElement>(null);
  const captchaMissing = captchaEnabled && !captchaToken;
  const errorEntries = Object.entries(fieldErrors);

  useEffect(() => {
    if (Object.keys(fieldErrors).length > 0) {
      errorSummaryRef.current?.focus();
    }
  }, [fieldErrors]);

  const dobValid = parseDateOnly(dateOfBirth) !== null;
  const under16 = dobValid && isUnder16(dateOfBirth);
  const adult = dobValid && !isUnder16(dateOfBirth);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setNotice(null);
    if (captchaMissing) {
      setNotice({ tone: "error", message: "Complete the human check to continue." });
      return;
    }
    const parsed = signUpSchema.safeParse({
      name,
      email,
      password,
      dateOfBirth,
      guardianEmail,
      guardianConsent,
      acceptTerms,
    });
    if (!parsed.success) {
      setFieldErrors(formatErrors(parsed.error.issues));
      return;
    }
    setFieldErrors({});
    setPending(true);
    try {
      const result = await signUpWithPassword({
        ...parsed.data,
        captchaToken: captchaToken ?? undefined,
      });
      if (!result.ok) {
        setNotice({ tone: result.demo ? "info" : "error", message: result.message });
        return;
      }
      if (result.needsVerification) {
        router.push(`/verify-email?email=${encodeURIComponent(parsed.data.email)}`);
        return;
      }
      router.push("/today");
      router.refresh();
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="space-y-6">
      <header className="space-y-2">
        <h1 className="font-heading text-3xl leading-tight tracking-tight text-ink sm:text-4xl">
          Create your account
        </h1>
        <p className="text-sm leading-relaxed text-muted-foreground">
          Free includes 30 credits a month, courses, notes and manual review.
        </p>
      </header>

      {!configured ? <DemoModeBanner /> : null}

      <form className="space-y-4" noValidate onSubmit={handleSubmit}>
        {notice ? <FormNotice tone={notice.tone}>{notice.message}</FormNotice> : null}

        {errorEntries.length > 0 ? (
          <div
            aria-label={`Check the form. ${errorEntries.map(([, message]) => message).join(" ")}`}
            className="rounded-xl border border-destructive/30 bg-destructive/10 px-3.5 py-3 text-sm leading-relaxed text-destructive outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
            ref={errorSummaryRef}
            role="alert"
            tabIndex={-1}
          >
            <p className="font-medium" id="signup-error-summary">
              Check the form for {errorEntries.length}{" "}
              {errorEntries.length === 1 ? "error" : "errors"}.
            </p>
            <ul className="mt-1.5 list-disc space-y-1 pl-4">
              {errorEntries.map(([field]) => {
                const target = FIELD_TARGETS[field];
                return (
                  <li key={field}>
                    <a
                      className="underline underline-offset-2"
                      href={`#${target?.id ?? field}`}
                    >
                      {target?.label ?? field}
                    </a>
                  </li>
                );
              })}
            </ul>
          </div>
        ) : null}

        <Field id="name" label="Name" error={fieldErrors.name}>
          <Input
            id="name"
            name="name"
            type="text"
            autoComplete="name"
            className="h-11 text-base"
            value={name}
            onChange={(event) => setName(event.target.value)}
            aria-invalid={fieldErrors.name ? true : undefined}
            aria-describedby={fieldErrors.name ? "name-error" : undefined}
          />
        </Field>

        <Field id="signup-email" label="Email" error={fieldErrors.email}>
          <Input
            id="signup-email"
            name="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            spellCheck={false}
            className="h-11 text-base"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            aria-invalid={fieldErrors.email ? true : undefined}
            aria-describedby={fieldErrors.email ? "signup-email-error" : undefined}
          />
        </Field>

        <Field
          id="signup-password"
          label="Password"
          hint="At least 8 characters."
          error={fieldErrors.password}
        >
          <Input
            id="signup-password"
            name="password"
            type="password"
            autoComplete="new-password"
            className="h-11 text-base"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            aria-invalid={fieldErrors.password ? true : undefined}
            aria-describedby={
              fieldErrors.password
                ? "signup-password-hint signup-password-error"
                : "signup-password-hint"
            }
          />
        </Field>

        <Field
          id="dateOfBirth"
          label="Date of birth"
          hint={
            under16
              ? "Because you're under 16, we need a parent or guardian's consent below."
              : "We use this only for our age gate and guardian-consent rules."
          }
          error={fieldErrors.dateOfBirth}
        >
          <Input
            id="dateOfBirth"
            name="dateOfBirth"
            type="date"
            autoComplete="bday"
            className="h-11 text-base"
            value={dateOfBirth}
            onChange={(event) => setDateOfBirth(event.target.value)}
            aria-invalid={fieldErrors.dateOfBirth ? true : undefined}
            aria-describedby={
              fieldErrors.dateOfBirth
                ? "dateOfBirth-hint dateOfBirth-error"
                : "dateOfBirth-hint"
            }
          />
        </Field>

        {under16 ? (
          <div className="space-y-4 rounded-xl border border-border bg-secondary/70 p-4">
            <p className="text-sm font-medium text-ink">Parent or guardian consent</p>
            <Field
              id="guardianEmail"
              label="Parent or guardian email"
              error={fieldErrors.guardianEmail}
            >
              <Input
                id="guardianEmail"
                name="guardianEmail"
                type="email"
                inputMode="email"
                autoComplete="off"
                className="h-11 text-base"
                value={guardianEmail}
                onChange={(event) => setGuardianEmail(event.target.value)}
                aria-invalid={fieldErrors.guardianEmail ? true : undefined}
                aria-describedby={
                  fieldErrors.guardianEmail ? "guardianEmail-error" : undefined
                }
              />
            </Field>
            <label className="flex items-start gap-2.5 text-sm leading-relaxed text-ink-soft">
              <input
                id="guardianConsent"
                name="guardianConsent"
                type="checkbox"
                className="mt-0.5 size-4 shrink-0 rounded border-input accent-[var(--primary)]"
                checked={guardianConsent}
                onChange={(event) => setGuardianConsent(event.target.checked)}
                aria-invalid={fieldErrors.guardianConsent ? true : undefined}
                aria-describedby={
                  fieldErrors.guardianConsent ? "guardianConsent-error" : undefined
                }
              />
              <span>
                My parent or guardian consents to me using Manan and has read the{" "}
                <Link href="/legal/privacy" className="text-primary underline underline-offset-2">
                  Privacy Policy
                </Link>
                .
              </span>
            </label>
            {fieldErrors.guardianConsent ? (
              <p id="guardianConsent-error" className="text-sm text-destructive">
                {fieldErrors.guardianConsent}
              </p>
            ) : null}
          </div>
        ) : null}

        <div className="space-y-1.5">
          <label className="flex items-start gap-2.5 text-sm leading-relaxed text-ink-soft">
            <input
              id="acceptTerms"
              name="acceptTerms"
              type="checkbox"
              className="mt-0.5 size-4 shrink-0 rounded border-input accent-[var(--primary)]"
              checked={acceptTerms}
              onChange={(event) => setAcceptTerms(event.target.checked)}
              aria-invalid={fieldErrors.acceptTerms ? true : undefined}
              aria-describedby={fieldErrors.acceptTerms ? "acceptTerms-error" : undefined}
            />
            <span>
              I agree to the{" "}
              <Link href="/legal/terms" className="text-primary underline underline-offset-2">
                Terms of Service
              </Link>{" "}
              and{" "}
              <Link href="/legal/privacy" className="text-primary underline underline-offset-2">
                Privacy Policy
              </Link>
              .
            </span>
          </label>
          {fieldErrors.acceptTerms ? (
            <p id="acceptTerms-error" className="text-sm text-destructive">
              {fieldErrors.acceptTerms}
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
          disabled={captchaMissing}
          aria-describedby={captchaMissing ? "captcha-hint" : undefined}
        >
          Create account
        </Button>
        {adult ? (
          <p className="text-xs leading-relaxed text-muted-foreground">
            You can update your details later in Settings.
          </p>
        ) : null}
      </form>

      {configured ? (
        <>
          <div
            className="flex items-center gap-3 text-xs text-muted-foreground"
            aria-hidden="true"
          >
            <span className="h-px flex-1 bg-border" />
            or
            <span className="h-px flex-1 bg-border" />
          </div>
          <GoogleButton
            label="Sign up with Google"
            onMessage={(message, tone) => setNotice({ tone, message })}
          />
        </>
      ) : null}

      <p className="text-center text-sm text-muted-foreground">
        Already have an account?{" "}
        <Link href="/sign-in" className="font-medium text-primary underline-offset-4 hover:underline">
          Sign in
        </Link>
      </p>
    </div>
  );
}
