/**
 * Resolve the client key for the in-memory rate limiter.
 *
 * Forwarded headers are attacker-controlled unless a trusted reverse proxy
 * strips/sets them. Deployments behind a proxy must opt in explicitly.
 */
export function getClientIp(request: Request): string {
  if (process.env.TRUST_PROXY !== "true") return "unknown";

  const headerName = process.env.TRUSTED_IP_HEADER || "x-forwarded-for";
  const value = request.headers.get(headerName);
  if (!value) return "unknown";

  const first = value.split(",")[0]?.trim();
  return first || "unknown";
}
