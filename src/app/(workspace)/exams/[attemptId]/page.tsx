import type { Metadata } from "next";

import { AttemptScreen } from "@/features/exams/components/attempt/attempt-screen";

export const metadata: Metadata = { title: "Exam attempt" };

export default async function AttemptPage({
  params,
}: {
  params: Promise<{ attemptId: string }>;
}) {
  const { attemptId } = await params;
  return <AttemptScreen key={attemptId} attemptId={attemptId} />;
}
