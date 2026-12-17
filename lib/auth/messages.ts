/**
 * Map Supabase/Stripe-style provider error strings into one honest, actionable
 * sentence. Never surface raw provider payloads to the user.
 */
export function describeAuthError(message: string | null | undefined): string {
  const value = (message ?? "").toLowerCase();
  if (!value.trim()) {
    return "We couldn't complete that request. Please try again.";
  }
  if (value.includes("invalid login credentials") || value.includes("invalid credentials")) {
    return "That email and password don't match an account.";
  }
  if (value.includes("email not confirmed")) {
    return "Confirm your email first — check your inbox for the verification link.";
  }
  if (value.includes("user already registered") || value.includes("already been registered")) {
    return "An account with that email already exists. Sign in instead.";
  }
  if (value.includes("password should be") || value.includes("weak password")) {
    return "Choose a stronger password with at least 8 characters.";
  }
  if (value.includes("rate limit") || value.includes("too many")) {
    return "Too many attempts. Wait a moment and try again.";
  }
  if (value.includes("session missing") || value.includes("invalid or expired")) {
    return "That link is invalid or has expired. Request a new one.";
  }
  if (value.includes("provider is not enabled") || value.includes("unsupported provider")) {
    return "That sign-in method isn't enabled on this deployment yet.";
  }
  if (value.includes("network") || value.includes("failed to fetch")) {
    return "Couldn't reach the sign-in service. Check your connection and try again.";
  }
  return "We couldn't complete that request. Please try again.";
}
