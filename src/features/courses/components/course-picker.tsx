"use client";

import { useMemo, useState } from "react";
import { Check, Search } from "lucide-react";

import { Input } from "@/components/ui/input";
import { cn } from "@/utils/cn";
import type { CatalogueCourse, KeyLearningArea } from "@/features/courses/services/curriculum/types";
import { COURSES } from "@/features/courses/services/curriculum/catalogue";
import { availabilityFor } from "./course-data";

const KLA_ORDER: KeyLearningArea[] = [
  "English",
  "Mathematics",
  "Science",
  "HSIE",
  "TAS",
  "Creative Arts",
  "PDHPE",
  "Languages",
];

/** Groups the catalogue by key learning area, in the spec's order. */
export function groupByKla(courses: readonly CatalogueCourse[]) {
  const groups = new Map<string, CatalogueCourse[]>();
  for (const course of courses) {
    const list = groups.get(course.kla) ?? [];
    list.push(course);
    groups.set(course.kla, list);
  }
  const ordered: Array<{ kla: string; courses: CatalogueCourse[] }> = [];
  for (const kla of KLA_ORDER) {
    const list = groups.get(kla);
    if (!list?.length) continue;
    ordered.push({
      kla,
      courses: [...list].sort((a, b) => a.title.localeCompare(b.title)),
    });
    groups.delete(kla);
  }
  for (const [kla, list] of groups) {
    ordered.push({ kla, courses: [...list].sort((a, b) => a.title.localeCompare(b.title)) });
  }
  return ordered;
}

export function CoursePicker({
  cohortYear,
  selected,
  onToggle,
  existingCodes,
}: {
  cohortYear: number;
  selected: ReadonlySet<string>;
  onToggle: (slug: string) => void;
  existingCodes?: ReadonlySet<string>;
}) {
  const [query, setQuery] = useState("");
  // Only the 23 selectable identities are offered (SPEC [7.1]); the 24th has
  // no NESA course number yet.
  const ordered = useMemo(
    () => groupByKla(COURSES.filter((course) => course.selectable)),
    [],
  );

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return ordered;
    return ordered
      .map((group) => ({
        ...group,
        courses: group.courses.filter(
          (course) =>
            course.title.toLowerCase().includes(needle) ||
            course.kla.toLowerCase().includes(needle) ||
            course.description.toLowerCase().includes(needle),
        ),
      }))
      .filter((group) => group.courses.length > 0);
  }, [ordered, query]);

  const total = filtered.reduce((sum, group) => sum + group.courses.length, 0);

  return (
    <div className="flex h-full min-h-0 flex-col gap-4">
      <div className="relative">
        <Search
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
        />
        <Input
          aria-label="Search courses"
          className="pl-9"
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search by course or learning area"
          type="search"
          value={query}
        />
      </div>

      <div
        aria-live="polite"
        className="flex items-baseline justify-between text-xs text-muted-foreground"
      >
        <span>{total} courses</span>
        <span className="font-mono tabular-nums">
          {selected.size} selected
        </span>
      </div>

      <div className="min-h-0 flex-1 space-y-6 overflow-y-auto pr-1">
        {filtered.length === 0 ? (
          <div className="rounded-lg border border-dashed border-border px-4 py-10 text-center">
            <p className="text-sm font-medium">No course matches “{query}”.</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Try the learning area, or part of a course title.
            </p>
          </div>
        ) : (
          filtered.map((group) => (
            <section aria-labelledby={`kla-${group.kla}`} key={group.kla}>
              <div className="flex items-center gap-3">
                <h3
                  className="text-2xs font-medium tracking-eyebrow text-muted-foreground uppercase"
                  id={`kla-${group.kla}`}
                >
                  {group.kla}
                </h3>
                <span aria-hidden="true" className="h-px flex-1 bg-border/70" />
              </div>
              <ul className="mt-2 space-y-1">
                {group.courses.map((course) => {
                  const availability = availabilityFor(course, cohortYear);
                  const added = existingCodes?.has(course.slug) ?? false;
                  const checked = selected.has(course.slug) || added;
                  const disabled = !availability.available || added;
                  return (
                    <li key={course.slug}>
                      <label
                        className={cn(
                          "flex cursor-pointer items-start gap-3 rounded-lg border border-transparent px-2.5 py-2.5 transition-colors duration-(--motion-micro)",
                          disabled
                            ? "cursor-not-allowed opacity-70"
                            : "hover:border-border/70 hover:bg-muted/40",
                          checked && !added && "border-primary/30 bg-primary/[0.05]",
                        )}
                      >
                        <span
                          aria-hidden="true"
                          className={cn(
                            "mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-[4px] border",
                            checked
                              ? "border-primary bg-primary text-primary-foreground"
                              : "border-input bg-background",
                          )}
                        >
                          {checked ? <Check className="size-3" strokeWidth={3} /> : null}
                        </span>
                        <input
                          checked={checked}
                          className="sr-only"
                          disabled={disabled}
                          onChange={() => onToggle(course.slug)}
                          type="checkbox"
                        />
                        <span className="min-w-0 flex-1">
                          <span className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                            <span className="text-sm font-medium text-foreground">
                              {course.title}
                            </span>
                            {availability.version ? (
                              <span className="font-mono text-2xs tabular-nums text-muted-foreground">
                                {availability.version.year}
                              </span>
                            ) : null}
                            {added ? (
                              <span className="rounded-full border border-border px-1.5 py-0.5 text-2xs text-muted-foreground">
                                Added
                              </span>
                            ) : null}
                          </span>
                          <span className="mt-0.5 block text-xs leading-5 text-muted-foreground">
                            {availability.available
                              ? course.description
                              : availability.reason}
                          </span>
                        </span>
                      </label>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))
        )}
      </div>
    </div>
  );
}
