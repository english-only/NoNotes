import { NextResponse } from "next/server";

export type ApiErrorCode =
  | "auth_not_configured"
  | "unauthenticated"
  | "csrf_failed"
  | "invalid_request"
  | "billing_not_configured"
  | "service_role_not_configured"
  | "internal_error"
  | string;

export function jsonError(
  status: number,
  code: ApiErrorCode,
  message: string,
): NextResponse {
  return NextResponse.json(
    { error: { code, message } },
    { status, headers: { "Cache-Control": "no-store" } },
  );
}
