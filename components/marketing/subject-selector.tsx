import { Section, SectionIntro } from "@/components/marketing/section";
import { getLandingDemos } from "@/components/marketing/subject-demos";
import { SubjectTabs } from "@/components/marketing/subject-tabs";

export function SubjectSelector() {
  const demos = getLandingDemos();
  return (
    <Section labelledBy="subjects-heading" tone="recessed">
      <SectionIntro
        id="subjects-heading"
        lede="Pick a course and see the kind of stuck moment Manan is built for. The agent asks a question, uses your own notes, then offers a mark."
        title="This is what help looks like in your subject."
      />
      <SubjectTabs demos={demos} />
    </Section>
  );
}
