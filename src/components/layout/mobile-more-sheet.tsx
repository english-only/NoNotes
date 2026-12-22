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
import { cn } from "@/utils/cn";

/**
 * The "More" sheet on small screens: Library, Exams, Plan, Insights, Tutor,
 * Settings, Billing and Account. It slides up from the bottom edge and closes
 * on navigation.
 */
export function MobileMoreSheet({
  open,
  onClose,
  pathname,
}: {
  open: boolean;
  onClose: () => void;
  pathname: string;
}) {
  return (
    <Sheet
      onOpenChange={(nextOpen) => {
        if (!nextOpen) onClose();
      }}
      open={open}
    >
      <SheetContent className="border-sidebar-border bg-sidebar p-0" side="bottom">
        <SheetHeader className="border-b border-sidebar-border/50 px-5 py-4 text-left">
          <SheetTitle className="font-heading text-sm font-semibold">More areas</SheetTitle>
          <SheetDescription className="text-xs">
            Library, exams, plan, insights, billing and settings.
          </SheetDescription>
        </SheetHeader>

        <ul className="grid gap-1 p-3 pb-[calc(env(safe-area-inset-bottom)+0.75rem)]">
          {mobileMoreItems.map((item) => {
            const Icon = item.icon;
            const active = isNavigationItemActive(pathname, item.href);
            return (
              <li key={item.href}>
                <Link
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex min-h-12 items-center gap-3 rounded-lg px-3 text-sm transition-colors duration-(--motion-micro)",
                    active
                      ? "bg-sidebar-accent font-medium text-sidebar-foreground"
                      : "text-muted-foreground hover:bg-sidebar-accent/60 hover:text-sidebar-foreground",
                  )}
                  href={item.href}
                  onClick={onClose}
                >
                  <Icon aria-hidden="true" className="size-4" strokeWidth={1.5} />
                  {item.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </SheetContent>
    </Sheet>
  );
}
