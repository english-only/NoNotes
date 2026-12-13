"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { MoreHorizontal } from "lucide-react";

import {
  isNavigationItemActive,
  mobileBarItems,
  navigationItems,
} from "@/components/layout/navigation";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * Below 1024 px the rail becomes a bottom bar with four areas plus "More"
 * (SPEC [5.10]). "More" holds the other five areas, so nothing becomes
 * unreachable on a phone.
 */
export function MobileTabBar() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  return (
    <nav
      aria-label="Main navigation"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-sidebar-border bg-sidebar pb-[env(safe-area-inset-bottom)] lg:hidden"
    >
      <ul className="grid grid-cols-5">
        {mobileBarItems.map((item) => {
          const Icon = item.icon;
          const active = isNavigationItemActive(pathname, item.href);
          return (
            <li key={item.href}>
              <Link
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex min-h-14 flex-col items-center justify-center gap-1 px-1 text-2xs transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                  active
                    ? "font-medium text-primary"
                    : "text-muted-foreground hover:text-sidebar-foreground",
                )}
                href={item.href}
              >
                <Icon aria-hidden="true" className="size-5" />
                <span>{item.label}</span>
              </Link>
            </li>
          );
        })}

        <li>
          <Sheet onOpenChange={setOpen} open={open}>
            <SheetTrigger
              render={
                <Button
                  aria-label="More areas"
                  className="flex min-h-14 w-full flex-col items-center justify-center gap-1 rounded-none px-1 text-2xs text-muted-foreground hover:text-sidebar-foreground"
                  variant="ghost"
                />
              }
            >
              <MoreHorizontal aria-hidden="true" className="size-5" />
              <span>More</span>
            </SheetTrigger>
            <SheetContent
              className="w-[min(19rem,calc(100vw-2rem))] border-sidebar-border bg-sidebar p-0"
              side="bottom"
            >
              <SheetHeader className="border-b border-sidebar-border/50 px-5 py-4 text-left">
                <SheetTitle className="font-heading text-sm font-semibold">
                  All areas
                </SheetTitle>
                <SheetDescription className="text-xs">
                  Five more places to study.
                </SheetDescription>
              </SheetHeader>

              <nav aria-label="All areas" className="flex flex-col gap-0.5 p-3">
                {navigationItems.map((item) => {
                  const Icon = item.icon;
                  const active = isNavigationItemActive(pathname, item.href);
                  return (
                    <Link
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm transition-[color,background-color] duration-150 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                        active
                          ? "bg-sidebar-accent font-medium text-sidebar-accent-foreground"
                          : "text-sidebar-foreground hover:bg-sidebar-accent/50",
                      )}
                      href={item.href}
                      key={item.href}
                      onClick={() => setOpen(false)}
                    >
                      <Icon aria-hidden="true" className="size-4" />
                      <span>{item.label}</span>
                    </Link>
                  );
                })}
              </nav>
            </SheetContent>
          </Sheet>
        </li>
      </ul>
    </nav>
  );
}
