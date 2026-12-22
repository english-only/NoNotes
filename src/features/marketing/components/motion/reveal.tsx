"use client";

import { useEffect, useLayoutEffect, useRef, type ReactNode } from "react";

const prefersReducedMotion = () =>
  typeof window !== "undefined" &&
  typeof window.matchMedia === "function" &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Reveals children once they scroll into view, by toggling a data attribute the
 * stylesheet transitions. The server renders the content visible, so a reader
 * without JavaScript, or with reduced motion, always sees it; the attribute is
 * only added on the client when motion is welcome.
 */
export function Reveal({
  children,
  delay = 0,
  className,
  as: Tag = "div",
}: {
  children: ReactNode;
  delay?: number;
  className?: string;
  as?: "div" | "span" | "li";
}) {
  const ref = useRef<HTMLElement | null>(null);

  useLayoutEffect(() => {
    const node = ref.current;
    if (!node || prefersReducedMotion()) return;
    const rect = node.getBoundingClientRect();
    const inView = rect.top < window.innerHeight * 0.92;
    node.dataset.reveal = inView ? "in" : "out";
  }, []);

  useEffect(() => {
    const node = ref.current;
    if (!node || prefersReducedMotion()) return;
    if (node.dataset.reveal === "in") return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            (entry.target as HTMLElement).dataset.reveal = "in";
            observer.disconnect();
          }
        }
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.05 },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return (
    <Tag
      ref={ref as never}
      className={className}
      style={{ transitionDelay: `${delay}ms` }}
    >
      {children}
    </Tag>
  );
}

/**
 * Splits a heading into words that rise on load. The words stay in the DOM in
 * order, so the accessible name is the original sentence.
 */
export function RevealWords({
  text,
  className,
  delay = 0,
}: {
  text: string;
  className?: string;
  delay?: number;
}) {
  const words = text.split(" ");
  return (
    <span className={className ? `${className} mk-words` : "mk-words"}>
      {words.map((word, index) => (
        <span key={`${word}-${index}`} className="mk-word">
          <span
            className="mk-word__inner"
            style={{ animationDelay: `${delay + index * 55}ms` }}
          >
            {word}
          </span>
          {index < words.length - 1 ? "\u00A0" : null}
        </span>
      ))}
    </span>
  );
}
