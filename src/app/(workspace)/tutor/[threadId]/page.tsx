import type { Metadata } from "next";

import { TutorThreadView } from "@/features/tutor/components/tutor-thread";

export const metadata: Metadata = { title: "Tutor thread" };

export default async function TutorThreadPage({
  params,
}: {
  params: Promise<{ threadId: string }>;
}) {
  const { threadId } = await params;
  return <TutorThreadView key={threadId} threadId={threadId} />;
}
