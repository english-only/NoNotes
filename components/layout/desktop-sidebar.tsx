"use client";

import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

import { Separator } from "@/components/ui/separator";
import { Button } from "@/components/ui/button";
import { SidebarNav } from "@/components/layout/sidebar-nav";
import { cn } from "@/lib/utils";

/**
 * The desktop rail (SPEC [5.9]): 240 px expanded, 72 px collapsed to icons.
 * Sticky to the viewport so every area stays one click away on long pages.
 */
export function DesktopSidebar() {
  const [collapsed, setCollapsed] = useState(false);

  return (
    <aside
      className={cn(
        "hidden shrink-0 border-r border-sidebar-border bg-sidebar transition-[width] duration-200 lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col lg:self-start",
        collapsed ? "w-[72px]" : "w-60",
      )}
    >
      <div
        className={cn(
          "flex h-full flex-col py-5",
          collapsed ? "px-2" : "px-4",
        )}
      >
        <div
          className={cn(
            "flex items-center gap-3",
            collapsed ? "justify-center" : "px-2",
          )}
        >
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
              <p className="truncate text-xs text-muted-foreground">
                Learn. Reflect. Master.
              </p>
            </div>
          )}
        </div>

        <Separator className="my-5 opacity-50" />

        <SidebarNav collapsed={collapsed} />

        {!collapsed && (
          <div className="mt-4 rounded-xl border border-sidebar-border/60 bg-background/20 p-3">
            <div className="flex items-center gap-2 text-xs font-medium text-sidebar-foreground/80">
              <span aria-hidden="true" className="size-1.5 rounded-full bg-success" />
              Local-first workspace
            </div>
            <p className="mt-1.5 text-micro leading-relaxed text-muted-foreground">
              Your study data stays on this device.
            </p>
          </div>
        )}

        <Button
          aria-expanded={!collapsed}
          aria-label={collapsed ? "Expand rail" : "Collapse rail"}
          className={cn("mt-2 text-muted-foreground", collapsed && "mx-auto")}
          onClick={() => setCollapsed((value) => !value)}
          size="icon-sm"
          variant="ghost"
        >
          {collapsed ? (
            <ChevronRight aria-hidden="true" />
          ) : (
            <ChevronLeft aria-hidden="true" />
          )}
        </Button>
      </div>
    </aside>
  );
}
