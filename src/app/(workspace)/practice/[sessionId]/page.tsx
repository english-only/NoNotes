import type { Metadata } from "next";

import { PracticeRunner } from "@/features/practice/components/practice-runner";

export const metadata: Metadata = {
  title: "Practice session",
};

export default async function PracticeSessionPage({
  params,
}: {
  params: Promise<{ sessionId: string }>;
}) {
  const { sessionId } = await params;
  return <PracticeRunner sessionId={sessionId} />;
}
