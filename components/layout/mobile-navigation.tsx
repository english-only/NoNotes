"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { MessageSquare, MoreHorizontal } from "lucide-react";

import { useAgent } from "@/components/agent/agent-provider";
import {
  isNavigationItemActive,
  mobileBarItems,
  mobileMoreItems,
  pinnedNavigationItem,
  type NavigationItem,
} from "@/components/layout/navigation";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

function BottomLink({ item, active }: { item: NavigationItem; active: boolean }) {
  const Icon = item.icon;
  return (
    <Link
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex min-h-14 flex-col items-center justify-center gap-1 px-1 text-2xs transition-colors duration-(--motion-micro) focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
        active
          ? "font-medium text-primary"
          : "text-muted-foreground hover:text-sidebar-foreground",
      )}
      href={item.href}
    >
      <Icon aria-hidden="true" className="size-5" strokeWidth={1.5} />
      <span>{item.label}</span>
    </Link>
  );
}

/**
 * Below 1024 px the rail becomes a bottom bar (SPEC v2 §4.5): Today, Courses,
 * **Ask** (centre, opens the drawer), Practice and More. Everything else lives
 * under "More".
 */
export function MobileTabBar() {
  const pathname = usePathname();
  const { openAgent, open } = useAgent();
  const [moreOpen, setMoreOpen] = useState(false);

  const today = mobileBarItems[0] ?? pinnedNavigationItem;
  const courses = mobileBarItems[1];
  const practice = mobileBarItems[2];

  return (
    <nav
      aria-label="Main navigation"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-sidebar-border bg-sidebar pb-[env(safe-area-inset-bottom)] lg:hidden"
    >
      <ul className="grid grid-cols-5">
        <li>
          <BottomLink active={isNavigationItemActive(pathname, today.href)} item={today} />
        </li>
        {courses ? (
          <li>
            <BottomLink
              active={isNavigationItemActive(pathname, courses.href)}
              item={courses}
            />
          </li>
        ) : null}

        <li>
          <button
            aria-controls="agent-drawer"
            aria-expanded={open}
            aria-label="Ask Manan"
            className={cn(
              "flex min-h-14 w-full flex-col items-center justify-center gap-1 px-1 text-2xs transition-colors duration-(--motion-micro) focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
              open || pathname === "/agent"
                ? "font-medium text-primary"
                : "text-muted-foreground hover:text-sidebar-foreground",
            )}
            onClick={openAgent}
            type="button"
          >
            <span className="flex size-9 items-center justify-center rounded-full border border-primary/20 bg-primary/10 text-primary">
              <MessageSquare aria-hidden="true" className="size-4" strokeWidth={1.5} />
            </span>
            <span>Ask</span>
          </button>
        </li>

        {practice ? (
          <li>
            <BottomLink
              active={isNavigationItemActive(pathname, practice.href)}
              item={practice}
            />
          </li>
        ) : null}

        <li>
          <Sheet onOpenChange={setMoreOpen} open={moreOpen}>
            <SheetTrigger
              render={
                <Button
                  aria-label="More areas"
                  className="flex min-h-14 w-full flex-col items-center justify-center gap-1 rounded-none px-1 text-2xs text-muted-foreground hover:text-sidebar-foreground"
                  variant="ghost"
                />
              }
            >
              <MoreHorizontal aria-hidden="true" className="size-5" strokeWidth={1.5} />
              <span>More</span>
            </SheetTrigger>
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
                      onClick={() => setMoreOpen(false)}
                    >
                      <Icon aria-hidden="true" className="size-4" strokeWidth={1.5} />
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
