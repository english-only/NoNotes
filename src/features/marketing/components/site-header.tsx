"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

import { MananMark } from "@/components/brand/manan-mark";
import { MARKETING_NAV } from "@/features/marketing/components/site";
import {
  LiquidCta,
  RolloverLink,
} from "@/features/marketing/components/motion-link";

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
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);

  const closeMenu = useCallback(() => {
    setOpen(false);
    requestAnimationFrame(() => triggerRef.current?.focus());
  }, []);

  useEffect(() => {
    if (!open) return;
    const root = sheetRef.current;
    if (!root) return;
    const closeButton = root.querySelector<HTMLElement>("[data-menu-close]");
    closeButton?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        closeMenu();
        return;
      }
      if (event.key !== "Tab") return;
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
  }, [open, closeMenu]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      className="sticky top-0 z-40 border-b border-rule/70 bg-background"
      data-scrolled={scrolled}
    >
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
        <Link
          aria-label="Manan home"
          className="group inline-flex min-h-11 items-center gap-2 rounded-md transition-opacity duration-200 hover:opacity-80"
          href="/"
        >
          <MananMark className="h-7 w-auto shrink-0" />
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

        <button
          aria-controls="mobile-marketing-menu"
          aria-expanded={open}
          aria-label="Open navigation menu"
          className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-border bg-card text-ink transition-colors duration-200 hover:border-foreground/25 hover:bg-secondary md:hidden"
          onClick={() => setOpen(true)}
          ref={triggerRef}
          type="button"
        >
          <Menu aria-hidden="true" className="size-5" />
        </button>

        {open
          ? createPortal(
          <>
            <div
              aria-hidden="true"
              className="fixed inset-0 z-40 bg-black/35 md:hidden"
              onClick={closeMenu}
            />
            <div
              aria-label="Menu"
              aria-modal="true"
              className="glass-overlay fixed inset-y-0 right-0 z-50 flex w-[min(20rem,calc(100vw-2rem))] flex-col border-l border-border md:hidden"
              id="mobile-marketing-menu"
              ref={sheetRef}
              role="dialog"
            >
              <div className="flex flex-row items-center justify-between gap-3 border-b border-border px-4 py-4">
                <p className="font-heading text-lg font-semibold text-foreground">
                  Menu
                </p>
                <button
                  aria-label="Close navigation menu"
                  className="inline-flex size-11 items-center justify-center rounded-lg text-foreground hover:bg-secondary"
                  data-menu-close=""
                  onClick={closeMenu}
                  type="button"
                >
                  <X aria-hidden="true" className="size-5" />
                </button>
              </div>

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
          </>,
          document.body,
        )
          : null}
      </div>
    </header>
  );
}
