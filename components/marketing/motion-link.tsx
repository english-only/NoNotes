import Link from "next/link";
import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

type RolloverLinkProps = {
  href: string;
  children: ReactNode;
  className?: string;
  ariaCurrent?: "page" | undefined;
  onClick?: () => void;
};

/**
 * Text link whose label rolls up to a fresh copy on hover/focus (SPEC §18.10 C).
 * The duplicate is aria-hidden so assistive tech reads the label once.
 */
export function RolloverLink({
  href,
  children,
  className,
  ariaCurrent,
  onClick,
}: RolloverLinkProps) {
  const content = (
    <span className="mk-roll">
      <span className="mk-roll__base">{children}</span>
      <span aria-hidden="true" className="mk-roll__over">
        {children}
      </span>
    </span>
  );

  if (href.startsWith("http")) {
    return (
      <a
        className={cn("mk-roll-link", className)}
        href={href}
        onClick={onClick}
        rel="noopener noreferrer"
        target="_blank"
      >
        {content}
      </a>
    );
  }

  return (
    <Link
      aria-current={ariaCurrent}
      className={cn("mk-roll-link", className)}
      href={href}
      onClick={onClick}
    >
      {content}
    </Link>
  );
}

/** Small decorative arrow used by arrow links and the liquid CTA. */
export function ArrowIcon({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      className={cn("size-4", className)}
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.5"
      viewBox="0 0 16 16"
    >
      <path d="M2.5 8h11" />
      <path d="M9.5 4l4 4-4 4" />
    </svg>
  );
}

type ArrowLinkProps = {
  href: string;
  children: ReactNode;
  className?: string;
};

/**
 * Inline link that already means "go": the first arrow slides out and a second
 * returns from the left, nudging the label (SPEC §18.10 C).
 */
export function ArrowLink({ href, children, className }: ArrowLinkProps) {
  const inner = (
    <>
      <span className="mk-arrow-link__label">{children}</span>
      <span aria-hidden="true" className="mk-arrow-link__slot">
        <ArrowIcon className="mk-arrow-link__arrow mk-arrow-link__arrow--out" />
        <ArrowIcon className="mk-arrow-link__arrow mk-arrow-link__arrow--in" />
      </span>
    </>
  );

  if (href.startsWith("http")) {
    return (
      <a
        className={cn("mk-arrow-link", className)}
        href={href}
        rel="noopener noreferrer"
        target="_blank"
      >
        {inner}
      </a>
    );
  }

  return (
    <Link className={cn("mk-arrow-link", className)} href={href}>
      {inner}
    </Link>
  );
}

type LiquidCtaProps = {
  href: string;
  children: ReactNode;
  variant?: "primary" | "secondary" | "onDark";
  className?: string;
};

/**
 * Primary call to action with the liquid arrow: the arrow pulls forward and
 * returns on leave, the control presses to scale(0.97). Static under reduced
 * motion. Use for primary actions only.
 */
export function LiquidCta({
  href,
  children,
  variant = "primary",
  className,
}: LiquidCtaProps) {
  return (
    <Link
      className={cn(
        "mk-liquid-cta group inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-5 py-2.5 text-base font-semibold",
        variant === "primary" &&
          "bg-primary text-primary-foreground hover:bg-indigo-deep",
        variant === "secondary" &&
          "border border-border bg-card text-foreground hover:border-foreground/30 hover:bg-secondary",
        variant === "onDark" &&
          "bg-paper text-indigo hover:bg-accent hover:text-indigo-deep",
        className,
      )}
      href={href}
    >
      <span>{children}</span>
      <span aria-hidden="true" className="mk-liquid-arrow">
        <ArrowIcon className="size-4" />
      </span>
    </Link>
  );
}
