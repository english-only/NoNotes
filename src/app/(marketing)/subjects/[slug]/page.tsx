import Link from "next/link";
import { notFound } from "next/navigation";
import { MessageSquareQuote } from "lucide-react";

import {
  COURSES,
  getCourse,
  syllabusVersionsForCourse,
} from "@/features/courses/services/curriculum/catalogue";
import { JsonLd } from "@/features/marketing/components/json-ld";
import { pageMetadata } from "@/features/marketing/components/metadata";
import { ArrowLink, LiquidCta } from "@/features/marketing/components/motion-link";
import { Section, SectionIntro } from "@/features/marketing/components/section";
import { absoluteUrl } from "@/features/marketing/components/site";
import { getSubjectDemo } from "@/features/marketing/components/subject-demos";

type Params = { slug: string };

export function generateStaticParams(): Params[] {
  return COURSES.map((course) => ({ slug: course.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<Params>;
}) {
  const { slug } = await params;
  const course = getCourse(slug);
  if (!course) {
    return pageMetadata({
      title: "Subject not found",
      description: "This subject could not be found.",
      path: `/subjects/${slug}`,
      noIndex: true,
    });
  }
  return pageMetadata({
    title: course.title,
    description: `${course.description} Study ${course.title} in Manan with notes, cards, practice and marking feedback for your cohort.`,
    path: `/subjects/${course.slug}`,
  });
}

export default async function SubjectPage({
  params,
}: {
  params: Promise<Params>;
}) {
  const { slug } = await params;
  const course = getCourse(slug);
  if (!course) notFound();

  const versions = syllabusVersionsForCourse(course.slug);
  const demo = getSubjectDemo(course.slug);
  const future = versions.find((version) => version.status === "future");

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
      {
        "@type": "ListItem",
        position: 3,
        name: course.title,
        item: absoluteUrl(`/subjects/${course.slug}`),
      },
    ],
  };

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
            <li>
              <Link
                className="inline-flex min-h-11 items-center underline underline-offset-4 hover:text-ink"
                href="/subjects"
              >
                Subjects
              </Link>
            </li>
            <li aria-hidden="true">/</li>
            <li aria-current="page" className="text-ink">
              {course.title}
            </li>
          </ol>
        </nav>

        <div className="mt-4 grid gap-8 lg:grid-cols-[1.15fr_0.85fr] lg:gap-14">
          <div className="min-w-0">
            <p className="text-xs font-semibold tracking-eyebrow text-saffron-ink uppercase">
              {course.kla}
            </p>
            <h1 className="mt-2 font-heading text-4xl font-semibold tracking-[-0.035em] text-ink text-balance sm:text-5xl">
              {course.title}
            </h1>
            <p className="mt-4 max-w-2xl text-lg leading-8 text-ink-soft">
              {course.description}
            </p>

            {!course.selectable ? (
              <div className="mt-6 max-w-2xl rounded-xl border border-border bg-saffron-soft px-5 py-4">
                <p className="text-base leading-7 text-ink">
                  <span className="font-semibold">
                    Not selectable in 1.0.
                  </span>{" "}
                  {course.title} is available from a future cohort
                  {future ? ` (first HSC ${future.firstHscYear})` : ""}. You can
                  read its topics and future syllabus document here, and select
                  it once your cohort reaches that document.
                </p>
              </div>
            ) : null}

            <div className="mt-6 flex flex-wrap items-center gap-3">
              {course.selectable ? (
                <LiquidCta href="/sign-up">Start studying</LiquidCta>
              ) : (
                <span className="inline-flex min-h-11 items-center rounded-lg border border-border bg-secondary px-4 text-base font-medium text-ink-soft">
                  Not selectable in 1.0
                </span>
              )}
              <LiquidCta href="/pricing" variant="secondary">
                See pricing
              </LiquidCta>
            </div>
          </div>

          <div className="min-w-0 rounded-xl border border-border bg-card p-5">
            <h2 className="font-heading text-lg font-semibold tracking-[-0.015em] text-ink">
              At a glance
            </h2>
            <dl className="mt-3 space-y-3 text-base">
              <div className="flex flex-wrap justify-between gap-x-4 gap-y-1 border-t border-border pt-3">
                <dt className="text-muted-foreground">Learning area</dt>
                <dd className="text-ink">{course.kla}</dd>
              </div>
              <div className="flex flex-wrap justify-between gap-x-4 gap-y-1 border-t border-border pt-3">
                <dt className="text-muted-foreground">Selectable</dt>
                <dd className="text-ink">
                  {course.selectable ? "Yes, for your cohort" : "Not in 1.0"}
                </dd>
              </div>
              <div className="flex flex-wrap justify-between gap-x-4 gap-y-1 border-t border-border pt-3">
                <dt className="text-muted-foreground">Topics</dt>
                <dd className="mk-num text-ink">{course.topics.length}</dd>
              </div>
              <div className="flex flex-wrap justify-between gap-x-4 gap-y-1 border-t border-border pt-3">
                <dt className="text-muted-foreground">Syllabus documents</dt>
                <dd className="mk-num text-ink">{versions.length}</dd>
              </div>
              <div className="flex flex-wrap justify-between gap-x-4 gap-y-1 border-t border-border pt-3">
                <dt className="text-muted-foreground">Credit estimate</dt>
                <dd className="mk-num text-ink">
                  {demo ? `${demo.creditEstimate} credits` : "Shown per action"}
                </dd>
              </div>
            </dl>
          </div>
        </div>
      </Section>

      {demo ? (
        <Section
          className="border-y border-border"
          labelledBy="subject-demo-heading"
          tone="recessed"
        >
          <SectionIntro
            id="subject-demo-heading"
            lede="A real stuck moment in this course, and how the agent responds without taking the thinking away from you."
            title={`How Manan helps in ${course.title}.`}
          />
          <div className="mt-8 grid gap-5 lg:grid-cols-[0.85fr_1.15fr]">
            <div className="min-w-0 rounded-xl border border-border bg-card p-5 sm:p-6">
              <p className="text-xs font-semibold tracking-eyebrow text-saffron-ink uppercase">
                {demo.module} · {demo.topicTitle}
              </p>
              <h3 className="mt-3 font-heading text-xl font-semibold tracking-[-0.02em] text-ink">
                The stuck moment
              </h3>
              <p className="mt-3 text-base leading-7 text-ink-soft">
                {demo.stuck}
              </p>
              <p className="mk-num mt-4 text-sm text-muted-foreground">
                Estimated {demo.creditEstimate} credits · estimate shown before
                the action runs
              </p>
            </div>

            <div className="min-w-0 rounded-xl border border-border bg-card p-5 sm:p-6">
              <div className="flex items-center gap-2">
                <MessageSquareQuote
                  aria-hidden="true"
                  className="size-4 text-primary"
                />
                <h3 className="m-0 text-base font-semibold text-ink">
                  Agent preview
                </h3>
              </div>
              <ol className="mt-4 space-y-3">
                {demo.turns.map((turn, index) => (
                  <li
                    className={
                      turn.speaker === "student"
                        ? "rounded-xl bg-accent px-3.5 py-2.5 text-sm leading-6 text-ink sm:ml-6"
                        : "rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm leading-6 text-ink sm:mr-6"
                    }
                    key={`${demo.slug}-turn-${index}`}
                  >
                    <span className="mb-1 block text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                      {turn.speaker === "student" ? "You" : "Manan agent"}
                    </span>
                    {turn.text}
                  </li>
                ))}
              </ol>
              <p className="mt-4 text-sm leading-6 text-ink-soft">
                {demo.nextStep}
              </p>
            </div>
          </div>
        </Section>
      ) : null}

      <Section labelledBy="topics-heading" tone="paper">
        <SectionIntro
          id="topics-heading"
          lede="Topic names, summaries and content points are written by Manan in its own words. They map your study to the syllabus document for your cohort."
          title={`Topics in ${course.title}.`}
        />
        <div className="mt-8 grid gap-5 md:grid-cols-2">
          {course.topics.map((topic) => (
            <article
              className="min-w-0 rounded-xl border border-border bg-card p-5"
              key={topic.slug}
            >
              <p className="text-xs font-semibold tracking-wide text-saffron-ink uppercase">
                {topic.module}
              </p>
              <h3 className="mt-2 font-heading text-xl font-semibold tracking-[-0.015em] text-ink">
                {topic.title}
              </h3>
              <p className="mt-2 text-base leading-7 text-ink-soft">
                {topic.summary}
              </p>
              <ul className="mt-4 list-disc space-y-1.5 pl-5 text-base leading-7 text-ink-soft marker:text-saffron">
                {topic.points.map((point) => (
                  <li key={point.code}>
                    <span className="mr-1.5 font-mono text-xs text-muted-foreground">
                      {point.code}
                    </span>
                    {point.text}
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      </Section>

      <Section
        className="border-t border-border"
        labelledBy="versions-heading"
        tone="recessed"
      >
        <div className="max-w-2xl">
          <SectionIntro
            id="versions-heading"
            lede="Manan links the official document for each version and never copies its text. Checked dates are recorded with each row."
            title="Syllabus documents."
          />
        </div>
        <ul className="mt-6 space-y-3">
          {versions.map((version) => (
            <li
              className="rounded-xl border border-border bg-card p-5"
              key={version.id}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="font-heading text-lg font-semibold tracking-[-0.015em] text-ink">
                    {version.title}
                  </h3>
                  <p className="mk-num mt-1 text-sm leading-6 text-ink-soft">
                    First HSC {version.firstHscYear}
                    {version.lastHscYear
                      ? ` · final HSC ${version.lastHscYear}`
                      : ""}
                    {` · checked ${version.checkedAt}`}
                  </p>
                  {version.implementationNote ? (
                    <p className="mt-1 text-sm leading-6 text-ink-soft">
                      {version.implementationNote}
                    </p>
                  ) : null}
                </div>
                <span className="rounded-md border border-border bg-background px-2 py-1 text-xs font-medium text-ink-soft">
                  {version.status === "current"
                    ? "Current"
                    : version.status === "future"
                      ? "Future"
                      : "Previous"}
                </span>
              </div>
              <div className="mt-2">
                <a
                  className="inline-flex min-h-11 items-center text-sm font-semibold text-primary underline underline-offset-4 hover:text-indigo-deep"
                  href={version.sourceUrl}
                  rel="noopener noreferrer"
                  target="_blank"
                >
                  Official syllabus document
                </a>
              </div>
            </li>
          ))}
        </ul>

        <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
          <ArrowLink href="/subjects">Back to all subjects</ArrowLink>
          <span aria-hidden="true" className="hidden text-muted-foreground sm:inline">
            ·
          </span>
          <ArrowLink href="/help">Read the help centre</ArrowLink>
        </div>
      </Section>
    </>
  );
}
