"use client";

import Link from "next/link";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { EXIT, SHORT } from "@/lib/motion";
import { cn } from "@/lib/utils";

import { AgentComposer } from "./agent-composer";
import { AgentMark } from "./agent-mark";
import { formatContextLabel, useAgent } from "./agent-provider";
import { AgentThread } from "./agent-thread";

const WIDTH_KEY = "manan-agent-drawer-width";
const MIN_WIDTH = 360;
const MAX_WIDTH = 560;
const DEFAULT_WIDTH = 400;

function clampWidth(value: number): number {
  return Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, Math.round(value)));
}

function readStoredWidth(): number {
  if (typeof window === "undefined") return DEFAULT_WIDTH;
  try {
    const raw = window.localStorage.getItem(WIDTH_KEY);
    if (!raw) return DEFAULT_WIDTH;
    const parsed = Number(raw);
    return Number.isFinite(parsed) ? clampWidth(parsed) : DEFAULT_WIDTH;
  } catch {
    return DEFAULT_WIDTH;
  }
}

function useIsMobile(): boolean {
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
      return;
    }
    const query = window.matchMedia("(max-width: 1023px)");
    const update = () => setIsMobile(query.matches);
    update();
    if (typeof query.addEventListener === "function") {
      query.addEventListener("change", update);
      return () => query.removeEventListener("change", update);
    }
    // Older Safari fallback.
    query.addListener?.(update);
    return () => query.removeListener?.(update);
  }, []);

  return isMobile;
}

/**
 * The persistent Ask Manan surface (SPEC v2 §4.4).
 *
 * Desktop: non-modal right drawer, 400px default, resizable 360–560px by
 * pointer or keyboard. Mobile: 85dvh bottom sheet with a drag handle, focus
 * trap and keyboard-aware offset. Mounted once in the workspace shell.
 */
export function AgentDrawer() {
  const { open, closeAgent, context, messages, credits } = useAgent();
  const isMobile = useIsMobile();
  const reduceMotion = useReducedMotion();

  const [width, setWidth] = useState(readStoredWidth);
  const widthRef = useRef(width);
  const commitWidth = useCallback((next: number) => {
    const clamped = clampWidth(next);
    widthRef.current = clamped;
    setWidth(clamped);
    try {
      window.localStorage.setItem(WIDTH_KEY, String(clamped));
    } catch {
      // The width still applies for this session.
    }
  }, []);

  const panelRef = useRef<HTMLDivElement>(null);
  const composerRef = useRef<HTMLTextAreaElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const resizeCleanupRef = useRef<(() => void) | null>(null);

  const [keyboardInset, setKeyboardInset] = useState(0);
  const [dragY, setDragY] = useState(0);
  const dragStartRef = useRef<number | null>(null);
  const dragYRef = useRef(0);

  // Escape/⌘J live in the provider; the drawer owns focus and layout.
  useEffect(() => {
    if (!open) return;
    const previous =
      typeof document !== "undefined" && document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    previousFocusRef.current = previous;

    const timer = window.setTimeout(() => {
      if (isMobile) panelRef.current?.focus();
      else composerRef.current?.focus();
    }, 0);

    return () => {
      window.clearTimeout(timer);
      const target = previousFocusRef.current;
      if (target && document.contains(target)) target.focus();
      previousFocusRef.current = null;
    };
  }, [open, isMobile]);

  useEffect(() => {
    if (!open || !isMobile) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [open, isMobile]);

  useEffect(() => {
    if (!open || !isMobile) return;
    const viewport = window.visualViewport;
    if (!viewport) return;
    const update = () => {
      const inset = Math.max(0, Math.round(window.innerHeight - viewport.height - viewport.offsetTop));
      setKeyboardInset(inset);
    };
    update();
    viewport.addEventListener("resize", update);
    viewport.addEventListener("scroll", update);
    return () => {
      viewport.removeEventListener("resize", update);
      viewport.removeEventListener("scroll", update);
    };
  }, [open, isMobile]);

  useEffect(
    () => () => {
      resizeCleanupRef.current?.();
    },
    [],
  );

  useEffect(() => {
    if (open && isMobile) return;
    dragStartRef.current = null;
    dragYRef.current = 0;
    const timer = window.setTimeout(() => setDragY(0), 0);
    return () => window.clearTimeout(timer);
  }, [open, isMobile]);

  const startResize = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.button !== undefined && event.button !== 0) return;
    event.preventDefault();
    resizeCleanupRef.current?.();
    const startX = event.clientX;
    const startWidth = widthRef.current;

    const handleMove = (moveEvent: PointerEvent) => {
      commitWidth(startWidth + (startX - moveEvent.clientX));
    };
    const handleUp = () => {
      window.removeEventListener("pointermove", handleMove);
      window.removeEventListener("pointerup", handleUp);
      window.removeEventListener("pointercancel", handleUp);
      resizeCleanupRef.current = null;
    };
    window.addEventListener("pointermove", handleMove);
    window.addEventListener("pointerup", handleUp);
    window.addEventListener("pointercancel", handleUp);
    resizeCleanupRef.current = handleUp;
  };

  const handleResizerKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    let next: number | null = null;
    if (event.key === "ArrowLeft") next = widthRef.current + 20;
    else if (event.key === "ArrowRight") next = widthRef.current - 20;
    else if (event.key === "Home") next = MIN_WIDTH;
    else if (event.key === "End") next = MAX_WIDTH;
    if (next === null) return;
    event.preventDefault();
    commitWidth(next);
  };

  const startSheetDrag = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!isMobile) return;
    dragStartRef.current = event.clientY;
    dragYRef.current = 0;
    try {
      event.currentTarget.setPointerCapture?.(event.pointerId);
    } catch {
      // Pointer capture is best-effort.
    }
  };

  const moveSheetDrag = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (dragStartRef.current === null) return;
    const next = Math.max(0, event.clientY - dragStartRef.current);
    dragYRef.current = next;
    setDragY(next);
  };

  const endSheetDrag = () => {
    if (dragStartRef.current === null) return;
    const distance = dragYRef.current;
    dragStartRef.current = null;
    dragYRef.current = 0;
    setDragY(0);
    if (distance > 96) closeAgent();
  };

  const handlePanelKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (!isMobile || event.key !== "Tab") return;
    const panel = panelRef.current;
    if (!panel) return;
    const isJsdom =
      typeof navigator !== "undefined" && /jsdom/i.test(navigator.userAgent);
    const focusable = Array.from(
      panel.querySelectorAll<HTMLElement>(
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
    if (focusable.length === 0) {
      event.preventDefault();
      panel.focus();
      return;
    }
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    const active = document.activeElement;
    const inside = active instanceof HTMLElement && focusable.includes(active);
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

  const contextLabel = formatContextLabel(context);

  const panelMotion = reduceMotion
    ? {
        initial: false as const,
        animate: { opacity: 1 },
        exit: { opacity: 1 },
      }
    : isMobile
      ? {
          initial: { opacity: 0, y: 40, scale: 0.97 },
          animate: { opacity: 1, y: 0, scale: 1 },
          exit: { opacity: 0, y: 32, transition: EXIT },
        }
      : {
          initial: { opacity: 0, x: 24, scale: 0.97 },
          animate: { opacity: 1, x: 0, scale: 1 },
          exit: { opacity: 0, x: 20, scale: 0.97, transition: EXIT },
        };

  const panelTransition = reduceMotion
    ? { duration: 0 }
    : { type: "spring" as const, stiffness: 340, damping: 34, mass: 0.9 };

  return (
    <AnimatePresence>
      {open && isMobile ? (
        <motion.div
          animate={{ opacity: 1 }}
          aria-hidden="true"
          className="fixed inset-0 z-40 bg-ink/35 backdrop-blur-(--scrim-blur)"
          exit={{ opacity: 0, transition: EXIT }}
          initial={reduceMotion ? false : { opacity: 0 }}
          key="agent-scrim"
          onClick={closeAgent}
          transition={reduceMotion ? { duration: 0 } : SHORT}
        />
      ) : null}

      {open ? (
        <motion.div
          animate={panelMotion.animate}
          aria-labelledby="agent-drawer-title"
          aria-modal={isMobile ? true : undefined}
          className={cn(
            "glass-overlay fixed z-50 flex flex-col overflow-hidden border-border text-foreground shadow-2xl outline-none",
            isMobile
              ? "inset-x-0 bottom-0 h-[85dvh] max-h-[85dvh] rounded-t-2xl border-t"
              : "inset-y-0 right-0 h-dvh max-w-full border-l",
          )}
          data-agent-drawer=""
          exit={panelMotion.exit}
          id="agent-drawer"
          initial={panelMotion.initial}
          key="agent-panel"
          onKeyDown={handlePanelKeyDown}
          ref={panelRef}
          role={isMobile ? "dialog" : "complementary"}
          style={
            isMobile
              ? { bottom: keyboardInset > 0 ? keyboardInset : undefined }
              : { width }
          }
          tabIndex={-1}
          transition={panelTransition}
        >
          {!isMobile ? (
            <div
              aria-label="Resize agent drawer"
              aria-orientation="vertical"
              aria-valuemax={MAX_WIDTH}
              aria-valuemin={MIN_WIDTH}
              aria-valuenow={width}
              className="absolute inset-y-0 left-0 z-10 hidden w-3 -translate-x-1/2 cursor-col-resize touch-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none lg:block"
              onKeyDown={handleResizerKeyDown}
              onPointerDown={startResize}
              role="separator"
              tabIndex={0}
            >
              <span
                aria-hidden="true"
                className="absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-border/60"
              />
            </div>
          ) : null}

          <div
            className="flex h-full min-h-0 flex-col"
            style={{
              transform: dragY > 0 ? `translateY(${dragY}px)` : undefined,
              transition:
                !reduceMotion && dragY === 0
                  ? "transform var(--motion-micro) var(--motion-ease-out)"
                  : undefined,
            }}
          >
            {isMobile ? (
              <div
                className="flex shrink-0 touch-none justify-center pt-2.5 pb-1"
                onPointerCancel={endSheetDrag}
                onPointerDown={startSheetDrag}
                onPointerMove={moveSheetDrag}
                onPointerUp={endSheetDrag}
              >
                <span aria-hidden="true" className="h-1 w-10 rounded-full bg-border" />
              </div>
            ) : null}

            <div className="flex shrink-0 items-start justify-between gap-3 px-4 pt-3">
              <div className="flex min-w-0 items-start gap-2.5">
                <AgentMark />
                <div className="min-w-0">
                  <h2
                    className="font-heading text-base font-semibold tracking-tight text-foreground"
                    id="agent-drawer-title"
                  >
                    Ask Manan
                  </h2>
                  <p className="mt-0.5 text-2xs text-muted-foreground">
                    {isMobile ? "Swipe down or press Esc to close" : "Esc closes · ⌘J reopens"}
                  </p>
                </div>
              </div>
              <Button
                aria-label="Close Ask Manan"
                className="min-h-11 min-w-11 shrink-0 text-muted-foreground"
                onClick={closeAgent}
                size="icon-sm"
                variant="ghost"
              >
                <X aria-hidden="true" strokeWidth={1.5} />
              </Button>
            </div>

            <div className="mt-2 flex shrink-0 flex-wrap items-center gap-1.5 px-4 pb-3">
              <span
                aria-label={`Context: ${contextLabel}`}
                className="inline-flex min-h-7 max-w-full items-center gap-1.5 rounded-full border border-border/70 bg-card/70 px-2.5 py-1 text-2xs"
              >
                <span className="shrink-0 text-muted-foreground">Context</span>
                <span className="truncate font-medium text-foreground">{contextLabel}</span>
              </span>
              <Link
                className="inline-flex min-h-11 items-center rounded-full border border-border/70 bg-card/70 px-2.5 py-1 font-mono text-2xs text-muted-foreground tabular-nums transition-colors duration-(--motion-micro) hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                href="/billing"
              >
                {credits.toLocaleString()} credits · demo
              </Link>
              <Link
                className="inline-flex min-h-11 items-center rounded-full px-2 py-1 text-2xs font-medium text-primary underline-offset-2 transition-colors duration-(--motion-micro) hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                href="/agent"
              >
                Open focused thread
              </Link>
            </div>

            <div className="flex min-h-0 flex-1 flex-col border-t border-border/60">
              <AgentThread className="px-4 py-4" context={context} messages={messages} />
            </div>

            <AgentComposer inputRef={composerRef} variant="drawer" />
          </div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
