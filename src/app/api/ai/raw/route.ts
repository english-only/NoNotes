import { NextResponse } from "next/server";
import { z } from "zod";

import { createSlidingWindowRateLimiter } from "@/lib/ai/gateway";
import { jsonError } from "@/lib/auth/http";
import { getCurrentUser } from "@/lib/auth/session";
import { createSupabaseServiceRoleClient } from "@/lib/database/hosted/server";
import { hasValidCsrfToken } from "@/lib/security/csrf";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** 256 KB is ample for a single raw model response plus JSON framing. */
export const MAX_AI_RAW_BODY_BYTES = 262_144;

const AiRawBodySchema = z
  .object({
    kind: z.enum(["marking", "generation", "tutor"]),
    model: z.string().trim().min(1).max(120),
    text: z.string().max(100_000),
  })
  .strict();

const rawLimiter = createSlidingWindowRateLimiter({
  windowMs: 60_000,
  maxRequests: 30,
});

export function __resetAiRawRouteForTests(): void {
  rawLimiter.reset();
}

export async function POST(request: Request): Promise<Response> {
  if (!hasValidCsrfToken(request)) {
    return jsonError(
      403,
      "csrf_failed",
      "The page security token is missing or invalid.",
    );
  }

  const user = await getCurrentUser();
  if (!user) {
    return jsonError(401, "unauthenticated", "Sign in to save AI audit output.");
  }
  if (user.isDemo) {
    return jsonError(
      403,
      "demo_mode",
      "Hosted sign-in is required to save AI audit output.",
    );
  }

  const contentType = request.headers.get("content-type") ?? "";
  if (!contentType.toLowerCase().startsWith("application/json")) {
    return jsonError(
      415,
      "invalid_content_type",
      "Content-Type must be application/json.",
    );
  }

  const limit = rawLimiter.check(`ai:raw:${user.id}`);
  if (!limit.allowed) {
    return NextResponse.json(
      {
        error: {
          code: "rate_limit",
          message: "Too many AI audit saves. Wait a moment, then try again.",
        },
      },
      {
        status: 429,
        headers: {
          "Cache-Control": "no-store",
          "Retry-After": String(limit.retryAfterSeconds),
        },
      },
    );
  }

  const declaredLength = request.headers.get("content-length");
  if (declaredLength !== null) {
    const declared = Number(declaredLength);
    if (Number.isFinite(declared) && declared > MAX_AI_RAW_BODY_BYTES) {
      return jsonError(413, "payload_too_large", "Request body is too large.");
    }
  }

  let rawText: string;
  try {
    rawText = await request.text();
  } catch {
    return jsonError(400, "invalid_request", "Send a valid JSON body.");
  }
  if (new TextEncoder().encode(rawText).byteLength > MAX_AI_RAW_BODY_BYTES) {
    return jsonError(413, "payload_too_large", "Request body is too large.");
  }

  let rawBody: unknown;
  try {
    rawBody = JSON.parse(rawText);
  } catch {
    return jsonError(400, "invalid_request", "Send a valid JSON body.");
  }
  const parsed = AiRawBodySchema.safeParse(rawBody);
  if (!parsed.success) {
    return jsonError(
      400,
      "invalid_request",
      parsed.error.issues[0]?.message ?? "The AI audit request was not valid.",
    );
  }

  const admin = createSupabaseServiceRoleClient();
  if (!admin) {
    return jsonError(
      503,
      "service_role_not_configured",
      "AI audit storage is not configured on this deployment.",
    );
  }

  try {
    const builder = admin.from("ai_raw_responses").insert({
      user_id: user.id,
      kind: parsed.data.kind,
      raw_output: parsed.data.text,
    }) as unknown as {
      select?: (columns: string) => {
        single?: () => Promise<{ data?: unknown; error?: unknown }>;
      };
    };
    let result: { data?: unknown; error?: unknown };
    if (typeof builder?.select === "function") {
      const selected = builder.select("id");
      result =
        typeof selected?.single === "function"
          ? await selected.single()
          : ((await Promise.resolve(selected)) as {
              data?: unknown;
              error?: unknown;
            });
    } else {
      result = (await Promise.resolve(builder)) as {
        data?: unknown;
        error?: unknown;
      };
    }
    const row = Array.isArray(result.data) ? result.data[0] : result.data;
    const id =
      row && typeof row === "object"
        ? (row as { id?: unknown }).id
        : null;
    if (result.error || typeof id !== "string" || !id) {
      return jsonError(
        500,
        "internal_error",
        "Could not save the AI response for audit. Try again.",
      );
    }
    return NextResponse.json(
      { id },
      { status: 201, headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return jsonError(
      500,
      "internal_error",
      "Could not save the AI response for audit. Try again.",
    );
  }
}
