"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";

import { CommandPalette } from "@/components/search/command-palette";
import { DesktopSidebar } from "@/components/layout/desktop-sidebar";
import { MobileTabBar } from "@/components/layout/mobile-navigation";
import {
  isNavigationItemActive,
  navigationItems,
} from "@/components/layout/navigation";

function resolvePageTitle(pathname: string): string {
  for (const item of navigationItems) {
    if (isNavigationItemActive(pathname, item.href)) return item.label;
  }
  return "Manan";
}

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const pageTitle = resolvePageTitle(pathname);

  return (
    <div className="app-backdrop flex min-h-dvh bg-background">
      {/* Skip link */}
      <a
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[100] focus:rounded-md focus:bg-background focus:px-3 focus:py-2 focus:text-sm focus:text-foreground focus:ring-2 focus:ring-ring focus:ring-offset-2"
        href="#main-content"
      >
        Skip to main content
      </a>

      <DesktopSidebar />

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="glass-veiled glass-veiled-edge sticky top-0 z-30 flex h-14 shrink-0 items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-2.5">
            <span
              aria-hidden="true"
              className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-primary/20 bg-primary/10 font-devanagari text-base leading-none text-primary lg:hidden"
            >
              म
            </span>
            <p className="truncate text-sm">
              <span className="hidden text-muted-foreground sm:inline">
                Manan /{" "}
              </span>
              <span className="font-medium text-foreground">{pageTitle}</span>
            </p>
          </div>

          <div className="flex items-center gap-2">
            <CommandPalette />
          </div>
        </header>

        <main
          className="min-w-0 flex-1 pb-16 lg:pb-0"
          id="main-content"
          tabIndex={-1}
        >
          {children}
        </main>
      </div>

      <MobileTabBar />
    </div>
  );
}
