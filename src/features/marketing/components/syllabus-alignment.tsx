import {
  CATALOGUE_STATS,
  currentSyllabusForCourse,
  getCourse,
} from "@/features/courses/services/curriculum/catalogue";
import { ArrowLink } from "@/features/marketing/components/motion-link";
import { MarginNote, Section, SectionIntro } from "@/features/marketing/components/section";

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
    <Section
      labelledBy="syllabus-heading"
      margin={
        <dl>
          <MarginNote term="Versions">
            {stats.current} current, {stats.future} future and {stats.superseded} previous
            documents are tracked, each labelled with the cohort it applies to.
          </MarginNote>
          <MarginNote term="Not copied">
            Manan writes its own summaries and links the official document, so the
            syllabus stays the source.
          </MarginNote>
          <div className="mt-4">
            <ArrowLink href="/subjects">Browse all subjects</ArrowLink>
          </div>
        </dl>
      }
      numeral="vii"
      tone="paper"
    >
      <SectionIntro
        id="syllabus-heading"
        lede="Tell Manan your HSC year. It resolves the syllabus document that applies to each course, so your notes, practice and marking stay inside the course you are actually studying."
        title="The right syllabus for your cohort."
      />

      <p className="mt-5 text-base leading-7 text-ink-soft">
        Manan writes its own topic summaries and content points, and links the
        official document for each version rather than copying its text. Future
        syllabuses and new courses are labelled with the cohort they apply to.
      </p>

      <dl className="mt-8 grid grid-cols-3 border-y border-rule/70">
        {[
          { label: "Course identities", value: stats.courseIdentities },
          { label: "Selectable", value: stats.selectable },
          { label: "Syllabus versions", value: stats.syllabusVersions },
        ].map((stat) => (
          <div className="border-r border-rule/50 py-4 pr-4 last:border-r-0 last:pr-0" key={stat.label}>
            <dt className="font-mono text-[10px] tracking-[0.14em] text-ink-soft uppercase">
              {stat.label}
            </dt>
            <dd className="mk-num mt-1 font-heading text-[2rem] leading-none text-ink">
              {stat.value}
            </dd>
          </div>
        ))}
      </dl>

      <table className="mt-6 w-full border-collapse text-left">
        <caption className="sr-only">Cohort resolution in practice</caption>
        <tbody>
          {examples.map((example) => (
            <tr className="border-b border-rule/50 align-baseline" key={example.slug}>
              <th className="py-2.5 pr-4 text-sm font-medium text-ink" scope="row">
                {example.title}
                <span className="ml-2 font-mono text-[10px] tracking-[0.12em] text-ink-soft uppercase">
                  {example.label}
                </span>
              </th>
              <td className="py-2.5 text-right text-sm text-ink-soft">{example.document}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Section>
  );
}
