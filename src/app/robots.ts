import type { MetadataRoute } from "next";

import { absoluteUrl, SITE_URL } from "@/features/marketing/components/site";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: [
          "/api/",
          "/auth/",
          "/today",
          "/courses",
          "/library",
          "/review",
          "/practice",
          "/exams",
          "/tutor",
          "/plan",
          "/insights",
          "/settings",
          "/welcome",
          "/billing",
          "/account",
          "/agent",
        ],
      },
    ],
    sitemap: absoluteUrl("/sitemap.xml"),
    host: SITE_URL,
  };
}
