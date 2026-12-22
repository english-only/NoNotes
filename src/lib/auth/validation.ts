import { z } from "zod";

/**
 * Auth form validation shared by the client forms and tests.
 * Age gate: under-16 accounts require a parent/guardian email and explicit
 * guardian consent (SPEC §16.4, §17.7).
 */

export const emailSchema = z
  .string()
  .trim()
  .min(1, "Enter your email address.")
  .max(254, "That email address is too long.")
  .toLowerCase()
  .pipe(z.email("Enter a valid email address."));

export const passwordSchema = z
  .string()
  .min(8, "Use at least 8 characters.")
  .max(72, "Use no more than 72 characters.");

export const signInSchema = z.object({
  email: emailSchema,
  password: z
    .string()
    .min(1, "Enter your password.")
    .max(72, "Use no more than 72 characters."),
});

export const signUpSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, "Enter your name.")
      .max(80, "Use no more than 80 characters."),
    email: emailSchema,
    password: passwordSchema,
    dateOfBirth: z
      .string()
      .trim()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Enter your date of birth as YYYY-MM-DD."),
    guardianEmail: z.string().trim().max(254).optional().or(z.literal("")),
    guardianConsent: z.boolean().optional(),
    acceptTerms: z
      .boolean()
      .refine((value) => value === true, "Please accept the Terms and Privacy Policy."),
  })
  .superRefine((value, ctx) => {
    const dob = parseDateOnly(value.dateOfBirth);
    if (!dob) {
      ctx.addIssue({
        code: "custom",
        path: ["dateOfBirth"],
        message: "Enter a valid date of birth.",
      });
      return;
    }
    const now = new Date();
    if (dob.getTime() > now.getTime()) {
      ctx.addIssue({
        code: "custom",
        path: ["dateOfBirth"],
        message: "Date of birth cannot be in the future.",
      });
      return;
    }
    const age = ageOn(value.dateOfBirth, now);
    if (age > 120) {
      ctx.addIssue({
        code: "custom",
        path: ["dateOfBirth"],
        message: "Enter a valid date of birth.",
      });
      return;
    }
    if (age < 16) {
      if (!value.guardianEmail || value.guardianEmail.trim() === "") {
        ctx.addIssue({
          code: "custom",
          path: ["guardianEmail"],
          message: "A parent or guardian email is required if you are under 16.",
        });
      } else if (!emailSchema.safeParse(value.guardianEmail).success) {
        ctx.addIssue({
          code: "custom",
          path: ["guardianEmail"],
          message: "Enter a valid parent or guardian email address.",
        });
      }
      if (value.guardianConsent !== true) {
        ctx.addIssue({
          code: "custom",
          path: ["guardianConsent"],
          message: "A parent or guardian must consent if you are under 16.",
        });
      }
    }
  });

export const magicLinkSchema = z.object({ email: emailSchema });

export const forgotPasswordSchema = z.object({ email: emailSchema });

export const resetPasswordSchema = z
  .object({
    password: passwordSchema,
    confirmPassword: z.string().min(1, "Confirm your new password."),
  })
  .refine((value) => value.password === value.confirmPassword, {
    path: ["confirmPassword"],
    message: "The passwords do not match.",
  });

export const verifyEmailSchema = z.object({ email: emailSchema });

export type SignInInput = z.infer<typeof signInSchema>;
export type SignUpInput = z.infer<typeof signUpSchema>;
export type MagicLinkInput = z.infer<typeof magicLinkSchema>;
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;
export type VerifyEmailInput = z.infer<typeof verifyEmailSchema>;

/** Parse a YYYY-MM-DD string as a UTC date, rejecting rolled-over dates. */
export function parseDateOnly(value: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }
  return date;
}

/** Age in whole years on `on` (UTC calendar date). */
export function ageOn(dateOfBirth: string, on: Date = new Date()): number {
  const dob = parseDateOnly(dateOfBirth);
  if (!dob) return Number.NaN;
  const year = on.getUTCFullYear();
  const month = on.getUTCMonth();
  const day = on.getUTCDate();
  let age = year - dob.getUTCFullYear();
  const beforeBirthday =
    month < dob.getUTCMonth() ||
    (month === dob.getUTCMonth() && day < dob.getUTCDate());
  if (beforeBirthday) age -= 1;
  return age;
}

export function isUnder16(dateOfBirth: string, on: Date = new Date()): boolean {
  const age = ageOn(dateOfBirth, on);
  return Number.isFinite(age) && age < 16;
}

/**
 * Only allow same-origin relative redirect targets (no `//host`, no
 * backslash tricks, no absolute URLs).
 */
export function safeRedirectPath(next: string | null | undefined, fallback = "/today"): string {
  if (!next) return fallback;
  const trimmed = next.trim();
  if (!trimmed.startsWith("/")) return fallback;
  if (trimmed.startsWith("//") || trimmed.includes("\\")) return fallback;
  if (/[\u0000-\u001f]/.test(trimmed)) return fallback;
  return trimmed;
}
