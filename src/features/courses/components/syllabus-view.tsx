"use client";

import { useMemo, useState } from "react";
import { Check, ListChecks } from "lucide-react";

import { useToast } from "@/components/ui/toast";
import { markContentPointCovered } from "@/lib/database/manan/repositories";
import type { ContentPoint, Progress, SyllabusModule } from "@/lib/database/manan/schema";
import type { PercentSummary } from "@/lib/domain/coverage";
import { cn } from "@/utils/cn";

/**
 * Syllabus structure: modules, content points and the covered checkbox
 * (SPEC [9.5]). A tick writes one progress row; the completion meter and
 * Insights both read the same rows.
 */
export function SyllabusView({
  courseId,
  modules,
  points,
  progress,
  completion,
  onChanged,
}: {
  courseId: string;
  modules: SyllabusModule[];
  points: ContentPoint[];
  progress: Progress[];
  completion: PercentSummary;
  onChanged?: () => void;
}) {
  const { push } = useToast();
  const [pending, setPending] = useState<Set<string>>(new Set());

  const covered = useMemo(
    () =>
      new Set(
        progress
          .filter((row) => row.coveredAt !== null)
          .map((row) => row.contentPointId),
      ),
    [progress],
  );

  const byModule = useMemo(() => {
    const map = new Map<string, ContentPoint[]>();
    for (const point of points) {
      const list = map.get(point.moduleId) ?? [];
      list.push(point);
      map.set(point.moduleId, list);
    }
    return map;
  }, [points]);

  async function toggle(point: ContentPoint) {
    if (pending.has(point.id)) return;
    const nextCovered = !covered.has(point.id);
    setPending((current) => new Set(current).add(point.id));
    try {
      await markContentPointCovered(courseId, point.id, nextCovered);
      onChanged?.();
    } catch {
      push({
        title: "Could not save the syllabus tick",
        description: "Try once more. Nothing else was changed.",
        tone: "warning",
      });
    } finally {
      setPending((current) => {
        const next = new Set(current);
        next.delete(point.id);
        return next;
      });
    }
  }

  if (!modules.length) {
    return (
      <div className="rounded-xl border border-dashed border-border px-6 py-12 text-center">
        <div className="mx-auto flex size-10 items-center justify-center rounded-xl border border-border bg-card text-muted-foreground">
          <ListChecks aria-hidden="true" className="size-4" />
        </div>
        <h2 className="mt-4 font-heading text-lg font-semibold">
          No syllabus structure yet
        </h2>
        <p className="mx-auto mt-1 max-w-md text-sm leading-6 text-muted-foreground">
          This course was added without a recorded syllabus document. Its topics
          still work; content points arrive when the document is in the
          catalogue.
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2 rounded-xl border border-border/70 bg-card/40 px-4 py-3">
        <div>
          <p className="text-xs font-medium">Syllabus completion</p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {completion.covered} of {completion.total} content points marked covered.
          </p>
        </div>
        <p className="font-mono text-2xl tabular-nums text-foreground">
          {completion.percent}%
        </p>
      </div>

      {modules.map((module) => {
        const modulePoints = (byModule.get(module.id) ?? []).sort(
          (a, b) => a.order - b.order,
        );
        const moduleCovered = modulePoints.filter((point) => covered.has(point.id)).length;
        return (
          <section
            aria-labelledby={`module-${module.id}`}
            className="overflow-hidden rounded-xl border border-border/70 bg-card/40"
            key={module.id}
          >
            <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-border/60 bg-muted/30 px-4 py-2.5">
              <h2
                className="font-heading text-base font-medium tracking-[-0.01em]"
                id={`module-${module.id}`}
              >
                {module.title}
              </h2>
              <span className="font-mono text-2xs tabular-nums text-muted-foreground">
                {moduleCovered}/{modulePoints.length} covered
              </span>
            </div>
            {modulePoints.length === 0 ? (
              <p className="px-4 py-4 text-xs text-muted-foreground">
                No content points recorded for this module.
              </p>
            ) : (
              <ul className="divide-y divide-border/50">
                {modulePoints.map((point) => {
                  const isCovered = covered.has(point.id);
                  const isPending = pending.has(point.id);
                  return (
                    <li key={point.id}>
                      <label
                        className={cn(
                          "flex cursor-pointer items-start gap-3 px-4 py-3 transition-colors duration-(--motion-micro)",
                          "hover:bg-muted/30",
                          isPending && "opacity-70",
                        )}
                      >
                        <span
                          aria-hidden="true"
                          className={cn(
                            "mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-[4px] border",
                            isCovered
                              ? "border-primary bg-primary text-primary-foreground"
                              : "border-input bg-background",
                          )}
                        >
                          {isCovered ? <Check className="size-3" strokeWidth={3} /> : null}
                        </span>
                        <input
                          checked={isCovered}
                          className="sr-only"
                          disabled={isPending}
                          onChange={() => void toggle(point)}
                          type="checkbox"
                        />
                        <span className="min-w-0 flex-1 text-sm leading-6">
                          <span className="mr-2 font-mono text-2xs tabular-nums text-muted-foreground">
                            {point.code}
                          </span>
                          {point.text}
                        </span>
                      </label>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        );
      })}
    </div>
  );
}
