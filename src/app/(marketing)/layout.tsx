import type { ReactNode } from "react";
import type { Metadata } from "next";

import "./marketing.css";
import { CursorAura } from "@/features/marketing/components/motion/cursor-aura";
import { SiteFooter } from "@/features/marketing/components/site-footer";
import { SiteHeader } from "@/features/marketing/components/site-header";
import { marketingMetadataBase } from "@/features/marketing/components/metadata";
import { SITE_DESCRIPTION } from "@/features/marketing/components/site";

export const metadata: Metadata = {
  metadataBase: marketingMetadataBase,
  applicationName: "Manan",
  description: SITE_DESCRIPTION,
  openGraph: {
    type: "website",
    locale: "en_AU",
    siteName: "Manan",
  },
  twitter: {
    card: "summary_large_image",
  },
};

export default function MarketingLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col bg-background text-foreground">
      <a
        className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-[70] focus:rounded-lg focus:bg-primary focus:px-4 focus:py-2.5 focus:text-base focus:font-semibold focus:text-primary-foreground"
        href="#main"
      >
        Skip to content
      </a>
      <CursorAura />
      <SiteHeader />
      <main className="flex-1" id="main" tabIndex={-1}>
        {children}
      </main>
      <SiteFooter />
    </div>
  );
}
