import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

import { CSRF_COOKIE } from "@/lib/security/constants";

/**
 * Next 16 Proxy. Adds a per-request CSP nonce and a readable double-submit
 * CSRF cookie. The API (excluded from the matcher) validates the token.
 *
 * CSP exception: `connect-src` must allow user-configured AI provider origins,
 * style attributes are used by the component layer, so style-src keeps
 * 'unsafe-inline', and the optional Cloudflare Turnstile widget needs its
 * challenges.cloudflare.com script and iframe origins. Scripts stay nonce +
 * strict-dynamic.
 */
export function proxy(request: NextRequest) {
  const nonce = crypto.randomUUID().replaceAll("-", "");
  const isDev = process.env.NODE_ENV === "development";
  const csp = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${isDev ? " 'unsafe-eval'" : ""} https://challenges.cloudflare.com`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self'",
    "worker-src 'self' blob:",
    "manifest-src 'self'",
    "frame-src 'self' https://challenges.cloudflare.com",
    "connect-src 'self' http: https: ws: wss:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", csp);

  const response = NextResponse.next({
    request: { headers: requestHeaders },
  });
  response.headers.set("Content-Security-Policy", csp);

  if (!request.cookies.get(CSRF_COOKIE)) {
    response.cookies.set(CSRF_COOKIE, crypto.randomUUID(), {
      httpOnly: false,
      sameSite: "lax",
      secure: request.nextUrl.protocol === "https:",
      path: "/",
    });
  }

  return response;
}

export const config = {
  matcher: [
    {
      source:
        "/((?!api|_next/static|_next/image|sw\\.js|sw-manifest\\.json|manifest\\.json|favicon\\.svg|icons/).*)",
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
  ],
};
