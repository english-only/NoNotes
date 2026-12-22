import type { MetadataRoute } from "next";

import { COURSES } from "@/features/courses/services/curriculum/catalogue";
import { absoluteUrl } from "@/features/marketing/components/site";

const LAST_MODIFIED = new Date("2026-12-17T00:00:00.000Z");

const STATIC_ROUTES: Array<{
  path: string;
  priority: number;
  changeFrequency: "weekly" | "monthly" | "yearly";
}> = [
  { path: "/", priority: 1, changeFrequency: "weekly" },
  { path: "/pricing", priority: 0.9, changeFrequency: "monthly" },
  { path: "/subjects", priority: 0.9, changeFrequency: "weekly" },
  { path: "/help", priority: 0.6, changeFrequency: "monthly" },
  { path: "/help/getting-started", priority: 0.5, changeFrequency: "monthly" },
  { path: "/help/credits-billing", priority: 0.5, changeFrequency: "monthly" },
  { path: "/help/uploads-offline", priority: 0.5, changeFrequency: "monthly" },
  { path: "/help/integrity", priority: 0.5, changeFrequency: "monthly" },
  { path: "/help/account-privacy", priority: 0.5, changeFrequency: "monthly" },
  { path: "/install", priority: 0.5, changeFrequency: "monthly" },
  { path: "/legal/terms", priority: 0.3, changeFrequency: "yearly" },
  { path: "/legal/privacy", priority: 0.3, changeFrequency: "yearly" },
  { path: "/legal/ai", priority: 0.3, changeFrequency: "yearly" },
  { path: "/legal/refunds", priority: 0.3, changeFrequency: "yearly" },
  { path: "/legal/acceptable-use", priority: 0.3, changeFrequency: "yearly" },
];

export default function sitemap(): MetadataRoute.Sitemap {
  const staticEntries: MetadataRoute.Sitemap = STATIC_ROUTES.map((route) => ({
    url: absoluteUrl(route.path),
    lastModified: LAST_MODIFIED,
    changeFrequency: route.changeFrequency,
    priority: route.priority,
  }));

  const subjectEntries: MetadataRoute.Sitemap = COURSES.map((course) => ({
    url: absoluteUrl(`/subjects/${course.slug}`),
    lastModified: LAST_MODIFIED,
    changeFrequency: "monthly",
    priority: 0.7,
  }));

  return [...staticEntries, ...subjectEntries];
}
