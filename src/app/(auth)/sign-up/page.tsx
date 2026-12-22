import type { Metadata } from "next";

import { SignUpForm } from "@/features/auth/components/sign-up-form";

export const metadata: Metadata = {
  title: "Create account",
  description: "Create your Manan account.",
};

export default function SignUpPage() {
  return <SignUpForm />;
}
