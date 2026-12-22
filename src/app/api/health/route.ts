import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Uptime probe. Returns no environment values or secrets. */
export function GET() {
  return NextResponse.json(
    { ok: true, service: "manan", version: "2.0.0" },
    { status: 200, headers: { "Cache-Control": "no-store" } },
  );
}
