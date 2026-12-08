"use client";

import { useEffect, useRef } from "react";

/**
 * Landing-only atmosphere. One pointer listener, one rAF write, no React state.
 * The effects are skipped entirely for reduced motion and coarse pointers.
 */
export function HeroAtmosphere({ children }: { children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (
      window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
      !window.matchMedia("(hover: hover) and (pointer: fine)").matches
    ) {
      return;
    }

    const node = ref.current;
    if (!node) return;
    let frame = 0;

    const onPointerMove = (event: PointerEvent) => {
      if (frame) return;
      frame = window.requestAnimationFrame(() => {
        const rect = node.getBoundingClientRect();
        const x = ((event.clientX - rect.left) / rect.width) * 100;
        const y = ((event.clientY - rect.top) / rect.height) * 100;
        node.style.setProperty("--spot-x", `${x}%`);
        node.style.setProperty("--spot-y", `${y}%`);
        frame = 0;
      });
    };

    node.addEventListener("pointermove", onPointerMove, { passive: true });
    return () => {
      node.removeEventListener("pointermove", onPointerMove);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <div ref={ref} className="relative isolate">
      <div aria-hidden="true" className="landing-ambient pointer-events-none absolute inset-0 -z-10" />
      <div aria-hidden="true" className="hero-spotlight pointer-events-none absolute inset-0 -z-10" />
      {children}
    </div>
  );
}
