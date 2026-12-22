"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";

import { useAgent } from "@/features/agent/components/agent-provider";
import { SidebarNav } from "@/components/layout/sidebar-nav";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/utils/cn";

/**
 * The desktop rail (SPEC v2 §4.5): 240 px expanded, 72 px collapsed to icons.
 * Sticky to the viewport so every area stays one click away on long pages.
 */
export function DesktopSidebar() {
  const [collapsed, setCollapsed] = useState(false);
  const { credits } = useAgent();

  return (
    <aside
      className={cn(
        "hidden shrink-0 border-r border-sidebar-border bg-sidebar transition-[width] duration-(--motion-short) lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col lg:self-start",
        collapsed ? "w-[72px]" : "w-60",
      )}
    >
      <div className={cn("flex h-full min-h-0 flex-col py-5", collapsed ? "px-2" : "px-4")}>
        <div className={cn("flex items-center gap-3", collapsed ? "justify-center" : "px-2")}>
          <span
            aria-hidden="true"
            className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-primary/20 bg-primary/10 font-devanagari text-lg leading-none text-primary"
          >
            म
          </span>
          {!collapsed && (
            <div className="min-w-0">
              <p className="truncate font-heading text-sm font-semibold tracking-tight text-sidebar-foreground">
                Manan
              </p>
              <p className="truncate text-xs text-muted-foreground">Learn. Reflect. Master.</p>
            </div>
          )}
        </div>

        <Separator className="my-5 opacity-50" />

        <SidebarNav collapsed={collapsed} />

        {!collapsed ? (
          <section
            aria-label="Workspace status"
            className="mt-4 rounded-xl border border-sidebar-border/60 bg-background/40 p-3"
          >
            <div className="flex items-center gap-2 text-xs font-medium text-sidebar-foreground/85">
              <span aria-hidden="true" className="size-1.5 rounded-full bg-success" />
              Hosted in Sydney
            </div>
            <dl className="mt-2 flex items-baseline justify-between gap-2">
              <dt className="text-2xs text-muted-foreground">Demo balance</dt>
              <dd className="font-mono text-xs text-foreground tabular-nums">
                {credits.toLocaleString()} credits
              </dd>
            </dl>
            <div className="mt-2 flex items-center gap-3 text-2xs">
              <Link
                className="text-primary underline-offset-2 transition-colors duration-(--motion-micro) hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                href="/billing"
              >
                Billing
              </Link>
              <Link
                className="text-muted-foreground underline-offset-2 transition-colors duration-(--motion-micro) hover:text-foreground hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                href="/account"
              >
                Account
              </Link>
            </div>
            <p className="mt-1.5 text-micro leading-relaxed text-muted-foreground">
              Local demo: study data stays in this browser.
            </p>
          </section>
        ) : null}

        <Button
          aria-expanded={!collapsed}
          aria-label={collapsed ? "Expand rail" : "Collapse rail"}
          className={cn("mt-2 text-muted-foreground", collapsed && "mx-auto")}
          onClick={() => setCollapsed((value) => !value)}
          size="icon-sm"
          variant="ghost"
        >
          {collapsed ? (
            <ChevronRight aria-hidden="true" strokeWidth={1.5} />
          ) : (
            <ChevronLeft aria-hidden="true" strokeWidth={1.5} />
          )}
        </Button>
      </div>
    </aside>
  );
}
