"use client";

import { useEffect, useRef } from "react";

type Target = { label: string } | null;

const motionAllowed = () =>
  typeof window !== "undefined" &&
  typeof window.matchMedia === "function" &&
  window.matchMedia("(pointer: fine)").matches &&
  !window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * A two-part pointer: a dot that tracks exactly and a ring that lags behind it
 * with a lerp, so the pair reads as a physical object. The ring inverts whatever
 * is under it (difference blend), grows over anything interactive, and shows the
 * element's `data-cursor` label. Touch and reduced-motion visitors never see it.
 */
export function CursorAura() {
  const dotRef = useRef<HTMLDivElement>(null);
  const ringRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!motionAllowed()) return;
    const dot = dotRef.current;
    const ring = ringRef.current;
    if (!dot || !ring) return;

    let targetX = window.innerWidth / 2;
    let targetY = window.innerHeight / 2;
    let ringX = targetX;
    let ringY = targetY;
    let scale = 1;
    let targetScale = 1;
    let frame = 0;
    let visible = false;
    let current: Target = null;
    let idleTimer = 0;

    const interactive = (node: Element | null): Target => {
      const el = node?.closest?.("[data-cursor], a, button, [role='button'], input, textarea, select");
      if (!el) return null;
      const label = el.getAttribute("data-cursor");
      return { label: label ?? "" };
    };

    const loop = () => {
      ringX += (targetX - ringX) * 0.16;
      ringY += (targetY - ringY) * 0.16;
      scale += (targetScale - scale) * 0.2;
      ring.style.transform = `translate3d(${ringX}px, ${ringY}px, 0) translate(-50%, -50%) scale(${scale.toFixed(3)})`;
      dot.style.transform = `translate3d(${targetX}px, ${targetY}px, 0) translate(-50%, -50%)`;
      frame = requestAnimationFrame(loop);
    };

    const onMove = (event: PointerEvent) => {
      targetX = event.clientX;
      targetY = event.clientY;
      if (!visible) {
        visible = true;
        dot.style.opacity = "1";
        ring.style.opacity = "1";
        ringX = targetX;
        ringY = targetY;
        document.documentElement.classList.add("mk-cursor-active");
      }
      // Stop burning frames when the pointer rests: the loop resumes on move.
      window.clearTimeout(idleTimer);
      idleTimer = window.setTimeout(() => {
        cancelAnimationFrame(frame);
        frame = 0;
      }, 900);
      if (!frame) frame = requestAnimationFrame(loop);
      const hit = interactive(event.target as Element);
      const changed = (hit?.label ?? null) !== (current?.label ?? null);
      current = hit;
      targetScale = hit ? 1.45 : 1;
      if (changed) {
        ring.dataset.active = hit ? "true" : "false";
        ring.textContent = hit?.label ?? "";
      }
    };

    const onLeave = () => {
      visible = false;
      dot.style.opacity = "0";
      ring.style.opacity = "0";
      document.documentElement.classList.remove("mk-cursor-active");
    };

    const onDown = () => {
      targetScale = (current ? 1.45 : 1) * 0.82;
    };
    const onUp = () => {
      targetScale = current ? 1.45 : 1;
    };

    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerdown", onDown, { passive: true });
    window.addEventListener("pointerup", onUp, { passive: true });
    document.addEventListener("pointerleave", onLeave);
    frame = requestAnimationFrame(loop);

    return () => {
      window.clearTimeout(idleTimer);
      document.documentElement.classList.remove("mk-cursor-active");
      cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointerup", onUp);
      document.removeEventListener("pointerleave", onLeave);
    };
  }, []);

  return (
    <>
      <div
        aria-hidden="true"
        className="mk-cursor-dot pointer-events-none fixed top-0 left-0 z-[70] hidden h-2 w-2 rounded-full bg-white opacity-0 md:block"
        ref={dotRef}
        style={{ transition: "opacity 200ms ease-out" }}
      />
      <div
        aria-hidden="true"
        className="mk-cursor-ring pointer-events-none fixed top-0 left-0 z-[69] hidden h-9 w-9 items-center justify-center rounded-full border border-ink/70 text-[10px] font-medium tracking-wide text-ink uppercase opacity-0 md:flex"
        ref={ringRef}
        style={{ transition: "opacity 240ms ease-out, background-color 220ms ease-out" }}
      />
    </>
  );
}
