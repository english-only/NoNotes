"use client";

import Link from "next/link";

import {
  isNavigationItemActive,
  mobileMoreItems,
} from "@/components/layout/navigation";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

/**
 * The mobile "More" sheet, lazily loaded on first open so the Base UI dialog
 * primitives stay out of the initial workspace shell bundle.
 */
export function MobileMoreSheet({
  pathname,
  open,
  onClose,
}: {
  pathname: string;
  open: boolean;
  onClose: () => void;
}) {
  return (
    <Sheet
      onOpenChange={(nextOpen) => {
        if (!nextOpen) onClose();
      }}
      open={open}
    >
      <SheetContent
        className="w-[min(19rem,calc(100vw-2rem))] border-sidebar-border bg-sidebar p-0"
        side="bottom"
      >
        <SheetHeader className="border-b border-sidebar-border/50 px-5 py-4 text-left">
          <SheetTitle className="font-heading text-sm font-semibold">More areas</SheetTitle>
          <SheetDescription className="text-xs">
            Library, exams, plan, insights, billing and settings.
          </SheetDescription>
        </SheetHeader>

        <nav aria-label="All areas" className="flex flex-col gap-0.5 p-3">
          {mobileMoreItems.map((item) => {
            const Icon = item.icon;
            const active = isNavigationItemActive(pathname, item.href);
            return (
              <Link
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm transition-[color,background-color] duration-(--motion-micro) focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                  active
                    ? "bg-sidebar-accent font-medium text-sidebar-accent-foreground"
                    : "text-sidebar-foreground hover:bg-sidebar-accent/50",
                )}
                href={item.href}
                key={item.href}
                onClick={onClose}
              >
                <Icon aria-hidden="true" className="size-4" strokeWidth={1.5} />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </SheetContent>
    </Sheet>
  );
}
