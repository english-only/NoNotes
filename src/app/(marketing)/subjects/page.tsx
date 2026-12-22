import Link from "next/link";

import {
  CATALOGUE_STATS,
  COURSES,
  syllabusVersionsForCourse,
} from "@/features/courses/services/curriculum/catalogue";
import type { KeyLearningArea } from "@/features/courses/services/curriculum/types";
import { JsonLd } from "@/features/marketing/components/json-ld";
import { pageMetadata } from "@/features/marketing/components/metadata";
import { Section } from "@/features/marketing/components/section";
import { absoluteUrl } from "@/features/marketing/components/site";

export const metadata = pageMetadata({
  title: "Subjects",
  description:
    "Browse the 24 HSC course identities in Manan. 23 are selectable at launch, with cohort-specific syllabus documents and subject-specific demos.",
  path: "/subjects",
});

const KLA_ORDER: KeyLearningArea[] = [
  "English",
  "Mathematics",
  "Science",
  "HSIE",
  "TAS",
];

const breadcrumbLd = {
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  itemListElement: [
    {
      "@type": "ListItem",
      position: 1,
      name: "Home",
      item: absoluteUrl("/"),
    },
    {
      "@type": "ListItem",
      position: 2,
      name: "Subjects",
      item: absoluteUrl("/subjects"),
    },
  ],
};

export default function SubjectsPage() {
  const stats = CATALOGUE_STATS;
  const notSelectable = COURSES.filter((course) => !course.selectable);

  return (
    <>
      <JsonLd data={breadcrumbLd} />
      <Section containerClassName="py-14 sm:py-16 lg:py-20">
        <nav aria-label="Breadcrumb">
          <ol className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            <li>
              <Link
                className="inline-flex min-h-11 items-center underline underline-offset-4 hover:text-ink"
                href="/"
              >
                Home
              </Link>
            </li>
            <li aria-hidden="true">/</li>
            <li aria-current="page" className="text-ink">
              Subjects
            </li>
          </ol>
        </nav>

        <h1 className="mt-3 max-w-3xl font-heading text-4xl font-semibold tracking-[-0.035em] text-ink text-balance sm:text-5xl">
          Subjects built for your cohort.
        </h1>
        <p className="mt-5 max-w-2xl text-lg leading-8 text-ink-soft">
          Manan lists {stats.courseIdentities} HSC course identities and{" "}
          {stats.selectable} selectable at launch, with {stats.syllabusVersions}{" "}
          syllabus versions tracked across current, future and previous
          cohorts. Each subject page shows a real study example and the topics
          Manan writes in its own words.
        </p>

        <div className="mt-7 max-w-2xl rounded-xl border border-border bg-card px-5 py-4">
          <p className="text-base leading-7 text-ink-soft">
            <span className="font-semibold text-ink">
              Not selectable in 1.0:
            </span>{" "}
            {notSelectable.map((course) => course.title).join(", ")}. This
            course is available from a future cohort and is listed here with
            its future syllabus document.
          </p>
        </div>
      </Section>

      {KLA_ORDER.map((kla) => {
        const courses = COURSES.filter((course) => course.kla === kla);
        if (courses.length === 0) return null;
        return (
          <Section
            className="border-t border-border"
            containerClassName="py-12 sm:py-14"
            key={kla}
            labelledBy={`kla-${kla.toLowerCase()}`}
          >
            <h2
              className="font-heading text-2xl font-semibold tracking-[-0.025em] text-ink sm:text-3xl"
              id={`kla-${kla.toLowerCase()}`}
            >
              {kla}
            </h2>
            <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {courses.map((course) => {
                const versions = syllabusVersionsForCourse(course.slug);
                const usable = versions.find((v) => v.status !== "superseded");
                const future = versions.find((v) => v.status === "future");
                return (
                  <li key={course.slug}>
                    <article className="mk-hover-card flex h-full min-w-0 flex-col rounded-xl border border-border bg-card p-5">
                      <h3 className="font-heading text-lg font-semibold tracking-[-0.015em] text-ink">
                        <Link
                          className="inline-flex min-h-11 items-center underline-offset-4 hover:underline"
                          href={`/subjects/${course.slug}`}
                        >
                          {course.title}
                        </Link>
                      </h3>
                      <p className="mt-1 text-base leading-7 text-ink-soft">
                        {course.description}
                      </p>
                      <div className="mt-auto pt-4 text-sm leading-6 text-muted-foreground">
                        <p>
                          {course.selectable
                            ? "Selectable for your cohort"
                            : "Not selectable in 1.0 · available from a future cohort"}
                        </p>
                        <p>
                          {course.selectable && usable
                            ? `${usable.title} · ${course.topics.length} topics`
                            : future
                              ? `${future.title} · first HSC ${future.firstHscYear}`
                              : `${course.topics.length} topics`}
                        </p>
                      </div>
                    </article>
                  </li>
                );
              })}
            </ul>
          </Section>
        );
      })}
    </>
  );
}
