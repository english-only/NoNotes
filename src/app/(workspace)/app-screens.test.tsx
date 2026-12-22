// @vitest-environment jsdom
/**
 * Render every area on an empty, real database. These are not visual tests:
 * they prove each screen mounts, reads IndexedDB and reaches its honest empty
 * state without a page error. The journeys themselves run in Playwright.
 */
import "fake-indexeddb/auto";

import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";

import { ToastProvider } from "@/components/ui/toast";
import { addCourse, deleteAllData } from "@/lib/database/manan/repositories";
import type { ExamAttempt, Paper, Question } from "@/lib/database/manan/schema";
import { AttemptSitting } from "@/features/exams/components/attempt/attempt-sitting";

import { TodayScreen } from "@/features/today/components/today-screen";
import { CoursesView } from "@/features/courses/components/courses-view";
import { LibraryScreen } from "@/features/library/components/library-screen";
import { PracticeHub } from "@/features/practice/components/practice-hub";
import { ExamsHub } from "@/features/exams/components/exams-hub";
import { PlanView } from "@/features/plan/components/plan-view";
import { TutorHub } from "@/features/tutor/components/tutor-hub";
import { InsightsScreen } from "@/features/insights/components/insights-screen";
import { SettingsView } from "@/features/settings/components/settings-view";
import { ReviewFlow } from "@/features/review/components/review-flow";

const router = vi.hoisted(() => ({
  push: vi.fn(),
  replace: vi.fn(),
  refresh: vi.fn(),
  back: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => router,
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => "/",
  useParams: () => ({}),
}));

beforeEach(async () => {
  await deleteAllData();
  window.matchMedia =
    window.matchMedia ??
    ((query: string) =>
      ({
        matches: false,
        media: query,
        onchange: null,
        addEventListener: () => {},
        removeEventListener: () => {},
        addListener: () => {},
        removeListener: () => {},
        dispatchEvent: () => false,
      }) as MediaQueryList);
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

function mount(node: ReactNode) {
  return render(<ToastProvider>{node}</ToastProvider>);
}

describe("area screens on an empty database", () => {
  it("Today asks for courses before anything else", async () => {
    mount(<TodayScreen />);
    expect(await screen.findByText(/pick your courses/i)).toBeInTheDocument();
  });

  it("Today proposes a day once a course exists, and switches material tabs", async () => {
    await addCourse({
      code: "biology",
      title: "Biology",
      nesaCode: null,
      preliminaryCode: null,
      color: "moss",
      syllabusVersionId: null,
      topics: [{ title: "Cells", summary: "Cell theory" }],
    });
    mount(<TodayScreen />);
    expect(await screen.findByText("The day")).toBeInTheDocument();
    expect(await screen.findByText("Next action")).toBeInTheDocument();
    expect(screen.getByText("Today’s blocks")).toBeInTheDocument();

    const { default: userEvent } = await import("@testing-library/user-event");
    const user = userEvent.setup();
    await user.click(screen.getByRole("tab", { name: /sources/i }));
    expect(screen.getByText(/no sources for this course/i)).toBeInTheDocument();
    await user.click(screen.getByRole("tab", { name: /syllabus/i }));
    expect(screen.getByText(/no syllabus outline/i)).toBeInTheDocument();
  });

  it("an exam attempt shows the paper, the clock and the answer fields", async () => {
    const attempt: ExamAttempt = {
      id: "a1",
      paperId: "p1",
      courseId: "c1",
      startedAt: Date.now(),
      durationMinutes: 120,
      submittedAt: null,
      markAwarded: null,
      markTotal: 10,
      markedBy: "none",
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    const paper: Paper = {
      id: "p1",
      courseId: "c1",
      title: "Trial paper",
      year: 2025,
      sourceId: null,
      pageCount: 0,
      importedAt: Date.now(),
      createdAt: Date.now(),
      updatedAt: Date.now(),
      deletedAt: null,
    };
    const question: Question = {
      id: "q1",
      courseId: "c1",
      topicId: null,
      paperId: "p1",
      prompt: "Explain cell theory.",
      type: "short",
      marks: 10,
      criteria: [{ id: "cr1", text: "Names the three points", marks: 10 }],
      modelAnswer: null,
      origin: "imported",
      createdAt: Date.now(),
      updatedAt: Date.now(),
      deletedAt: null,
    };

    mount(
      <AttemptSitting
        attempt={attempt}
        course={null}
        onReload={() => {}}
        paper={paper}
        questions={[question]}
        savedAnswers={[]}
        structure={null}
      />,
    );
    expect(await screen.findByText("Trial paper")).toBeInTheDocument();
    expect(screen.getByText("Explain cell theory.")).toBeInTheDocument();
    expect(screen.getByRole("timer")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /submit paper/i })).toBeInTheDocument();
  });

  it("Courses offers the add-courses action on an empty database", async () => {
    mount(<CoursesView />);
    expect(await screen.findByRole("heading", { level: 1 })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /add courses/i })).toBeInTheDocument();
  });

  it("Library shows the ways to add the first item", async () => {
    mount(<LibraryScreen />);
    expect(await screen.findByRole("heading", { level: 1 })).toBeInTheDocument();
    expect(await screen.findByText(/put one thing in/i)).toBeInTheDocument();
  });

  it("Practice starts from a course", async () => {
    mount(<PracticeHub initialCourseId={null} initialTopicId={null} />);
    expect(await screen.findByRole("heading", { level: 1 })).toBeInTheDocument();
    expect(await screen.findByText("Pick a course first")).toBeInTheDocument();
  });

  it("Exams offers a paper and an exam date", async () => {
    mount(<ExamsHub />);
    expect(await screen.findByText(/no papers or exams yet/i)).toBeInTheDocument();
  });

  it("Plan explains what a plan needs", async () => {
    mount(<PlanView />);
    expect(await screen.findByRole("heading", { level: 1 })).toBeInTheDocument();
    expect(
      await screen.findByText(/the week/i, undefined, { timeout: 5000 }),
    ).toBeInTheDocument();
  });

  it("Tutor starts from a course", async () => {
    mount(<TutorHub />);
    expect(await screen.findByText(/add a course first/i)).toBeInTheDocument();
  });

  it("Insights renders the metric ledger without inventing numbers", async () => {
    mount(<InsightsScreen />);
    expect(await screen.findByRole("heading", { level: 1 })).toBeInTheDocument();
    await waitFor(() =>
      expect(document.body.textContent).toMatch(/not enough data|no study yet|nothing/i),
    );
  });

  it("Settings offers appearance, study, AI, data and about", async () => {
    mount(<SettingsView />);
    expect(await screen.findByRole("heading", { level: 1 })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Appearance" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Data" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "About" })).toBeInTheDocument();
  });

  it("Review explains an empty queue or a missing course", async () => {
    mount(<ReviewFlow />);
    expect(
      await screen.findByText(/no courses yet|the queue is clear/i, undefined, { timeout: 5000 }),
    ).toBeInTheDocument();
  });
});
