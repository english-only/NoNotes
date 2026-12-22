"use client";

import { lazy, Suspense, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { Loader2, MessageSquare } from "lucide-react";

import { useAgent } from "@/features/agent/components/agent-provider";
import { DesktopSidebar } from "@/components/layout/desktop-sidebar";
import { MobileTabBar } from "@/components/layout/mobile-navigation";
import { navigationTitleFor } from "@/components/layout/navigation";
import { CommandPalette } from "@/components/shared/search/command-palette";
import { Button } from "@/components/ui/button";

const AgentDrawer = lazy(() =>
  import("@/features/agent/components/agent-drawer").then((module) => ({
    default: module.AgentDrawer,
  })),
);

const EXTRA_TITLES: Array<{ match: (pathname: string) => boolean; label: string }> = [
  {
    match: (pathname) => pathname === "/review" || pathname.startsWith("/review/"),
    label: "Review",
  },
  { match: (pathname) => pathname === "/welcome", label: "Welcome" },
  { match: (pathname) => pathname === "/billing" || pathname.startsWith("/billing/"), label: "Billing" },
  { match: (pathname) => pathname === "/account" || pathname.startsWith("/account/"), label: "Account" },
  { match: (pathname) => pathname === "/tutor" || pathname.startsWith("/tutor/"), label: "Tutor" },
  { match: (pathname) => pathname === "/offline", label: "Offline" },
];

export function resolvePageTitle(pathname: string): string {
  const fromNavigation = navigationTitleFor(pathname);
  if (fromNavigation) return fromNavigation;
  for (const extra of EXTRA_TITLES) {
    if (extra.match(pathname)) return extra.label;
  }
  return "Manan";
}

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { openAgent, open, isStreaming } = useAgent();
  const [agentMounted, setAgentMounted] = useState(open);
  if (open && !agentMounted) setAgentMounted(true);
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
        <header className="glass-veiled glass-veiled-edge sticky top-0 z-30 flex h-14 shrink-0 items-center justify-between gap-2 px-4 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-2.5">
            <span
              aria-hidden="true"
              className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-primary/20 bg-primary/10 font-devanagari text-base leading-none text-primary lg:hidden"
            >
              म
            </span>
            <p className="truncate text-sm">
              <span className="hidden text-muted-foreground sm:inline">Manan / </span>
              <span className="font-medium text-foreground">{pageTitle}</span>
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <Button
              aria-controls="agent-drawer"
              aria-expanded={open}
              aria-label="Ask Manan (⌘J)"
              className="min-h-11 gap-1.5 border-border/50 bg-card/50 px-2.5"
              onClick={openAgent}
              size="sm"
              variant="outline"
            >
              {isStreaming ? (
                <Loader2
                  aria-hidden="true"
                  className="animate-spin motion-reduce:animate-none"
                  strokeWidth={1.5}
                />
              ) : (
                <MessageSquare aria-hidden="true" strokeWidth={1.5} />
              )}
              <span className="hidden sm:inline">Ask Manan</span>
              <span className="sm:hidden">Ask</span>
              <kbd className="hidden rounded border border-border/50 bg-muted/40 px-1.5 py-0.5 font-mono text-2xs text-muted-foreground md:inline">
                ⌘&nbsp;J
              </kbd>
            </Button>
            <CommandPalette />
          </div>
        </header>

        <main className="min-w-0 flex-1 pb-16 lg:pb-0" id="main-content" tabIndex={-1}>
          {children}
        </main>
      </div>

      <MobileTabBar />
      {agentMounted ? (
        <Suspense fallback={null}>
          <AgentDrawer />
        </Suspense>
      ) : null}
    </div>
  );
}
