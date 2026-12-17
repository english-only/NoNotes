import { CourseDetailView } from "@/app/(workspace)/courses/_components/course-detail-view";

export const metadata = { title: "Course" };

export default async function CoursePage({
  params,
}: {
  params: Promise<{ courseId: string }>;
}) {
  const { courseId } = await params;
  return <CourseDetailView courseId={courseId} />;
}
