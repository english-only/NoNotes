import {
  CATALOGUE_STATS,
  currentSyllabusForCourse,
  getCourse,
} from "@/lib/curriculum/catalogue";
import { ArrowLink } from "@/components/marketing/motion-link";
import { Section, SectionIntro } from "@/components/marketing/section";

const COHORT_EXAMPLES = [
  { slug: "biology", cohort: 2028, label: "HSC 2028" },
  { slug: "mathematics-advanced", cohort: 2027, label: "HSC 2027" },
  { slug: "english-standard", cohort: 2026, label: "HSC 2026" },
];

export function SyllabusAlignment() {
  const stats = CATALOGUE_STATS;
  const examples = COHORT_EXAMPLES.map((example) => {
    const course = getCourse(example.slug);
    const version = currentSyllabusForCourse(example.slug, example.cohort);
    return {
      ...example,
      title: course?.title ?? example.slug,
      document: version?.title ?? "No document recorded",
    };
  });

  return (
    <Section labelledBy="syllabus-heading" tone="paper">
      <div className="grid gap-10 lg:grid-cols-[1fr_1fr] lg:gap-14">
        <div className="min-w-0">
          <SectionIntro
            id="syllabus-heading"
            lede="Tell Manan your HSC year. It resolves the syllabus document that applies to each course, so your notes, practice and marking stay inside the course you are actually studying."
            title="The right syllabus for your cohort."
          />
          <p className="mt-5 max-w-xl text-base leading-7 text-ink-soft">
            Manan writes its own topic summaries and content points, and links
            the official document for each version rather than copying its
            text. Future syllabuses and new courses are labelled with the cohort
            they apply to.
          </p>
          <div className="mt-4">
            <ArrowLink href="/subjects">Browse all subjects</ArrowLink>
          </div>
        </div>

        <div className="min-w-0 space-y-6">
          <dl className="grid grid-cols-3 gap-4 border-y border-border py-5">
            <div>
              <dt className="text-sm text-muted-foreground">Course identities</dt>
              <dd className="mk-num mt-1 font-heading text-3xl font-semibold text-ink">
                {stats.courseIdentities}
              </dd>
            </div>
            <div>
              <dt className="text-sm text-muted-foreground">Selectable</dt>
              <dd className="mk-num mt-1 font-heading text-3xl font-semibold text-ink">
                {stats.selectable}
              </dd>
            </div>
            <div>
              <dt className="text-sm text-muted-foreground">Syllabus versions</dt>
              <dd className="mk-num mt-1 font-heading text-3xl font-semibold text-ink">
                {stats.syllabusVersions}
              </dd>
            </div>
          </dl>

          <div className="rounded-xl border border-border bg-card p-4">
            <p className="text-sm font-semibold text-ink">
              Cohort resolution in practice
            </p>
            <ul className="mt-3 space-y-2.5">
              {examples.map((example) => (
                <li
                  className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 border-t border-border pt-2.5 first:border-t-0 first:pt-0"
                  key={example.slug}
                >
                  <span className="text-base text-ink">
                    {example.title} · {example.label}
                  </span>
                  <span className="text-sm text-ink-soft">
                    {example.document}
                  </span>
                </li>
              ))}
            </ul>
            <p className="mt-3 text-xs text-muted-foreground">
              Tracked versions: {stats.current} current, {stats.future} future
              and {stats.superseded} previous.
            </p>
          </div>
        </div>
      </div>
    </Section>
  );
}
