/** Typed persistence errors shared by the repository facade and undo flow. */

export class HostedAuthRequiredError extends Error {
  readonly code = "auth_required" as const;

  constructor(message = "Sign in to access your hosted Manan data.") {
    super(message);
    this.name = "HostedAuthRequiredError";
  }
}
