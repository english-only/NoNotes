"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { MARKETING_NAV } from "@/components/marketing/site";
import {
  LiquidCta,
  RolloverLink,
} from "@/components/marketing/motion-link";

function isActive(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

function getFocusable(root: HTMLElement): HTMLElement[] {
  const isJsdom =
    typeof navigator !== "undefined" && /jsdom/i.test(navigator.userAgent);
  return Array.from(
    root.querySelectorAll<HTMLElement>(
      'a[href], button, textarea, input, select, [tabindex]',
    ),
  ).filter((element) => {
    if (element.tabIndex < 0) return false;
    if (
      element.hasAttribute("disabled") ||
      element.getAttribute("aria-disabled") === "true"
    ) {
      return false;
    }
    if (
      element.closest('[hidden], [aria-hidden="true"]') ||
      element.getAttribute("aria-hidden") === "true"
    ) {
      return false;
    }
    if (element.classList.contains("hidden")) return false;
    const style = window.getComputedStyle(element);
    if (style.display === "none" || style.visibility === "hidden") return false;
    if (!isJsdom) {
      const rendered =
        element.getClientRects().length > 0 || element.offsetParent !== null;
      if (!rendered) return false;
    }
    return true;
  });
}

export function SiteHeader() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const sheetRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Tab") return;
      const root = sheetRef.current;
      if (!root) return;
      const focusable = getFocusable(root);
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement;
      const inside =
        active instanceof HTMLElement && focusable.includes(active);
      if (event.shiftKey) {
        if (!inside || active === first) {
          event.preventDefault();
          last.focus();
        }
      } else if (!inside || active === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", handleKeyDown, true);
    return () => document.removeEventListener("keydown", handleKeyDown, true);
  }, [open]);

  return (
    <header className="glass-veiled glass-veiled-edge sticky top-0 z-40">
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
        <Link
          aria-label="Manan home"
          className="inline-flex min-h-11 items-center gap-2 rounded-md"
          href="/"
        >
          <span
            aria-hidden="true"
            className="font-devanagari text-xl leading-none text-saffron-ink"
          >
            मनन
          </span>
          <span className="font-heading text-xl font-semibold tracking-[-0.02em] text-ink">
            Manan
          </span>
        </Link>

        <nav aria-label="Primary" className="hidden items-center gap-0.5 md:flex">
          {MARKETING_NAV.map((item) => {
            const active = isActive(pathname, item.href);
            return (
              <RolloverLink
                ariaCurrent={active ? "page" : undefined}
                className={
                  active
                    ? "rounded-md bg-accent px-3 text-sm font-medium text-primary"
                    : "rounded-md px-3 text-sm font-medium text-ink-soft hover:text-ink"
                }
                href={item.href}
                key={item.href}
              >
                {item.label}
              </RolloverLink>
            );
          })}
        </nav>

        <div className="hidden items-center gap-2 md:flex">
          <RolloverLink
            className={
              isActive(pathname, "/sign-in")
                ? "rounded-md bg-accent px-3 text-sm font-medium text-primary"
                : "rounded-md px-3 text-sm font-medium text-ink-soft hover:text-ink"
            }
            href="/sign-in"
          >
            Sign in
          </RolloverLink>
          <LiquidCta className="px-4 py-2 text-sm" href="/sign-up">
            Start free
          </LiquidCta>
        </div>

        <Sheet onOpenChange={setOpen} open={open}>
          <SheetTrigger
            aria-label="Open navigation menu"
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-border bg-card text-ink md:hidden"
          >
            <Menu aria-hidden="true" className="size-5" />
          </SheetTrigger>
          <SheetContent
            className="flex flex-col"
            showCloseButton={false}
            side="right"
          >
            <div className="flex min-h-0 flex-1 flex-col" ref={sheetRef}>
              <SheetHeader className="flex flex-row items-center justify-between gap-3 border-b border-border">
                <SheetTitle className="font-heading text-lg font-semibold">
                  Menu
                </SheetTitle>
                <SheetClose
                  render={
                    <Button
                      aria-label="Close navigation menu"
                      className="size-11"
                      size="icon-lg"
                      variant="ghost"
                    />
                  }
                >
                  <X aria-hidden="true" className="size-5" />
                </SheetClose>
              </SheetHeader>

              <nav
                aria-label="Mobile"
                className="flex flex-1 flex-col gap-1 px-4 py-2"
              >
              {MARKETING_NAV.map((item) => (
                <Link
                  aria-current={
                    isActive(pathname, item.href) ? "page" : undefined
                  }
                  className={
                    isActive(pathname, item.href)
                      ? "flex min-h-11 items-center rounded-lg bg-accent px-3 text-lg font-medium text-primary"
                      : "flex min-h-11 items-center rounded-lg px-3 text-lg font-medium text-ink hover:bg-secondary"
                  }
                  href={item.href}
                  key={item.href}
                  onClick={() => setOpen(false)}
                >
                  {item.label}
                </Link>
              ))}
                <div className="mt-4 flex flex-col gap-2 border-t border-border pt-4">
                  <Link
                    className="flex min-h-11 items-center justify-center rounded-lg border border-border bg-card px-4 text-base font-semibold text-ink"
                    href="/sign-in"
                    onClick={() => setOpen(false)}
                  >
                    Sign in
                  </Link>
                  <Link
                    className="flex min-h-11 items-center justify-center rounded-lg bg-primary px-4 text-base font-semibold text-primary-foreground"
                    href="/sign-up"
                    onClick={() => setOpen(false)}
                  >
                    Start free
                  </Link>
                </div>
              </nav>
            </div>
          </SheetContent>
        </Sheet>
      </div>
    </header>
  );
}
