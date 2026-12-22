import type { Metadata } from "next";

import { ForgotPasswordForm } from "@/features/auth/components/forgot-password-form";

export const metadata: Metadata = {
  title: "Forgot password",
  description: "Request a password reset link for your Manan account.",
};

export default function ForgotPasswordPage() {
  return <ForgotPasswordForm />;
}
