import { MarginNote, Section, SectionIntro } from "@/features/marketing/components/section";
import { getLandingDemos } from "@/features/marketing/components/subject-demos";
import { SubjectTabs } from "@/features/marketing/components/subject-tabs";

export function SubjectSelector() {
  const demos = getLandingDemos();
  return (
    <Section
      contentClassName="max-w-none"
      labelledBy="subjects-heading"
      margin={
        <dl>
          <MarginNote term="Courses">
            Every course in the selector ships with its modules and outcomes, and a
            demo like the one below.
          </MarginNote>
          <MarginNote term="Built from">
            Each course is mapped to its NESA syllabus outcomes, not to a guess at
            what might be asked.
          </MarginNote>
        </dl>
      }
      numeral="iv"
      tone="paper"
    >
      <SectionIntro
        id="subjects-heading"
        lede="Pick a course and see the kind of stuck moment Manan is built for. The agent asks a question, uses your own notes, then offers a mark."
        title="This is what help looks like in your subject."
      />
      <SubjectTabs demos={demos} />
    </Section>
  );
}
