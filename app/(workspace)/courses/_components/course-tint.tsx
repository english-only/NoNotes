import { cn } from "@/lib/utils";

/**
 * The eight course identity tints (SPEC [9.6]). The course row stores the
 * token name, never a hex value. The tint is used as a graphic mark — a stripe
 * or a dot — so it needs 3:1, not 4.5:1, and text always uses ink.
 */
const TINT_VAR: Record<string, string> = {
  indigo: "var(--primary)",
  saffron: "var(--saffron)",
  moss: "var(--chart-2)",
  plum: "var(--chart-4)",
  clay: "var(--chart-5)",
  slate: "var(--muted-foreground)",
  rose: "var(--destructive)",
  teal: "var(--chart-1)",
};

export function tintVar(tint: string | null | undefined): string {
  return (tint && TINT_VAR[tint]) || "var(--primary)";
}

export function CourseStripe({
  tint,
  className,
}: {
  tint: string | null | undefined;
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={cn("absolute inset-x-0 top-0 h-[3px]", className)}
      style={{ backgroundColor: tintVar(tint) }}
    />
  );
}

export function CourseDot({
  tint,
  className,
}: {
  tint: string | null | undefined;
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={cn("inline-block size-2 shrink-0 rounded-full", className)}
      style={{ backgroundColor: tintVar(tint) }}
    />
  );
}
