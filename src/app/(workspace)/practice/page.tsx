import type { Metadata } from "next";

import { PracticeHub } from "@/features/practice/components/practice-hub";

export const metadata: Metadata = {
  title: "Practice",
  description:
    "Questions from your own papers and sources, marked against a rubric, with six error kinds and an honest estimate label.",
};

type SearchParams = Record<string, string | string[] | undefined>;

export default async function PracticePage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const params = await searchParams;
  const courseId = typeof params.courseId === "string" ? params.courseId : null;
  const topicId = typeof params.topicId === "string" ? params.topicId : null;

  return <PracticeHub initialCourseId={courseId} initialTopicId={topicId} />;
}
