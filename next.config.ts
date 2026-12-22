import type { NextConfig } from "next";

/**
 * Baseline security headers. The CSP is set per request in `proxy.ts` because
 * it carries a fresh nonce; it cannot be a static header here. AI provider
 * origins remain a documented connect-src exception (user-configured).
 */
const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=()",
  },
  {
    key: "Strict-Transport-Security",
    value: "max-age=31536000; includeSubDomains",
  },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
];

const nextConfig: NextConfig = {
  // Do not advertise the framework/version in responses.
  poweredByHeader: false,
  // The dev server binds localhost; browsing it over 127.0.0.1 is a different
  // origin, which silently blocks the HMR websocket and leaves Fast Refresh
  // dead (stale UI, retrying sockets). Both spellings are first-party here.
  allowedDevOrigins: ["localhost", "127.0.0.1"],
  // The dev overlay covers the lower-left rail; the shell owns that corner.
  devIndicators: false,
  async headers() {
    return [
      {
        source: "/sw.js",
        headers: [
          { key: "Cache-Control", value: "no-store, max-age=0, must-revalidate" },
        ],
      },
      {
        source: "/sw-manifest.json",
        headers: [
          { key: "Cache-Control", value: "no-store, max-age=0, must-revalidate" },
        ],
      },
      {
        source: "/:path*",
        headers: securityHeaders,
      },
    ];
  },
};

export default nextConfig;
