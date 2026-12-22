"use client";

import { useRef, type ReactNode } from "react";

const reduced = () =>
  typeof window !== "undefined" &&
  typeof window.matchMedia === "function" &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Perspective tilt with a travelling glare, bounded to `max` degrees so text on
 * the surface stays readable. Written with a transform and a CSS variable, so it
 * adds no JavaScript dependency; off for touch and reduced motion.
 */
export function Tilt({
  children,
  className,
  max = 7,
}: {
  children: ReactNode;
  className?: string;
  max?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);

  return (
    <div
      ref={ref}
      className={className}
      style={{
        perspective: "900px",
        transition:
          "transform 260ms cubic-bezier(0.22, 1, 0.36, 1), box-shadow 260ms ease-out, border-color 260ms ease-out, background-color 260ms ease-out",
        transformStyle: "preserve-3d",
        willChange: "transform",
      }}
      onPointerMove={(event) => {
        const node = ref.current;
        if (!node || event.pointerType !== "mouse" || reduced()) return;
        const rect = node.getBoundingClientRect();
        const px = (event.clientX - rect.left) / rect.width;
        const py = (event.clientY - rect.top) / rect.height;
        node.style.transform = `rotateX(${((0.5 - py) * max * 2).toFixed(2)}deg) rotateY(${((px - 0.5) * max * 2).toFixed(2)}deg)`;
        node.style.setProperty("--mk-glare-x", `${(px * 100).toFixed(0)}%`);
        node.style.setProperty("--mk-glare-y", `${(py * 100).toFixed(0)}%`);
        node.style.setProperty("--mk-glare-opacity", "1");
      }}
      onPointerLeave={() => {
        const node = ref.current;
        if (!node) return;
        node.style.transform = "rotateX(0deg) rotateY(0deg)";
        node.style.setProperty("--mk-glare-opacity", "0");
      }}
    >
      {children}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-[inherit]"
        style={{
          background:
            "radial-gradient(420px circle at var(--mk-glare-x, 50%) var(--mk-glare-y, 50%), color-mix(in oklch, var(--indigo) 11%, transparent), transparent 62%)",
          opacity: "var(--mk-glare-opacity, 0)",
          transition: "opacity 240ms ease-out",
        }}
      />
    </div>
  );
}
