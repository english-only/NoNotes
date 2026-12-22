"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { lazy, Suspense, useCallback, useEffect, useRef, useState } from "react";
import { MessageSquare, MoreHorizontal } from "lucide-react";

import { useAgent } from "@/features/agent/components/agent-provider";
import {
  isNavigationItemActive,
  mobileBarItems,
  pinnedNavigationItem,
  type NavigationItem,
  mobileMoreItems,
} from "@/components/layout/navigation";
import { cn } from "@/utils/cn";

const MobileMoreSheet = lazy(() =>
  import("@/components/layout/mobile-more-sheet").then((module) => ({
    default: module.MobileMoreSheet,
  })),
);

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
  const [moreMounted, setMoreMounted] = useState(false);
  const moreButtonRef = useRef<HTMLButtonElement>(null);
  const wasMoreOpen = useRef(false);

  const today = mobileBarItems[0] ?? pinnedNavigationItem;
  const courses = mobileBarItems[1];
  const practice = mobileBarItems[2];
  // "More" owns Library, Exams, Plan, Insights, Settings, Billing and Account,
  // so it has to show as the active tab on those screens too.
  const moreActive = mobileMoreItems.some(
    (item) => pathname === item.href || pathname.startsWith(`${item.href}/`),
  );

  useEffect(() => {
    if (moreOpen) {
      wasMoreOpen.current = true;
      return;
    }
    if (wasMoreOpen.current) {
      moreButtonRef.current?.focus();
      wasMoreOpen.current = false;
    }
  }, [moreOpen]);

  const closeMore = useCallback(() => setMoreOpen(false), []);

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
          <button
            aria-expanded={moreOpen}
            aria-haspopup="dialog"
            aria-current={moreActive ? "page" : undefined}
            aria-label="More areas"
            className={
              moreActive
                ? "flex min-h-14 w-full flex-col items-center justify-center gap-1 rounded-none px-1 text-2xs font-medium text-sidebar-primary transition-colors duration-(--motion-micro) focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                : "flex min-h-14 w-full flex-col items-center justify-center gap-1 rounded-none px-1 text-2xs text-muted-foreground transition-colors duration-(--motion-micro) hover:text-sidebar-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            }
            onClick={() => {
              setMoreMounted(true);
              setMoreOpen(true);
            }}
            ref={moreButtonRef}
            type="button"
          >
            <MoreHorizontal aria-hidden="true" className="size-5" strokeWidth={1.5} />
            <span>More</span>
          </button>
        </li>
      </ul>
      {moreMounted ? (
        <Suspense fallback={null}>
          <MobileMoreSheet
            onClose={closeMore}
            open={moreOpen}
            pathname={pathname}
          />
        </Suspense>
      ) : null}
    </nav>
  );
}
