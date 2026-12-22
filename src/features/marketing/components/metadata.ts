import type { Metadata } from "next";

import { absoluteUrl, SITE_DESCRIPTION, SITE_URL } from "@/features/marketing/components/site";

export const marketingMetadataBase = new URL(SITE_URL);

type PageMetaInput = {
  title: string;
  description: string;
  path: string;
  absoluteTitle?: boolean;
  noIndex?: boolean;
};

/** Consistent canonical, Open Graph and Twitter metadata for marketing routes. */
export function pageMetadata({
  title,
  description,
  path,
  absoluteTitle = false,
  noIndex = false,
}: PageMetaInput): Metadata {
  const fullTitle = absoluteTitle ? title : `${title} — Manan`;
  const url = absoluteUrl(path);
  const image = {
    url: absoluteUrl("/opengraph-image"),
    width: 1200,
    height: 630,
    alt: "Manan — Learn. Reflect. Master.",
  };
  return {
    metadataBase: marketingMetadataBase,
    title: absoluteTitle ? { absolute: title } : title,
    description,
    alternates: { canonical: url },
    openGraph: {
      type: "website",
      locale: "en_AU",
      siteName: "Manan",
      url,
      title: fullTitle,
      description,
      images: [image],
    },
    twitter: {
      card: "summary_large_image",
      title: fullTitle,
      description,
      images: [image],
    },
    ...(noIndex ? { robots: { index: false, follow: true } } : {}),
  };
}

export const HOME_DESCRIPTION = SITE_DESCRIPTION;
