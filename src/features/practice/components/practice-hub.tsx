"use client";

import {
  ArrowRight,
  BookOpen,
  ChevronRight,
  FilePlus2,
  FileText,
  PenLine,
  Target,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { lazy, Suspense, useCallback, useMemo, useState } from "react";

import {
  EmptyPanel,
  PageFrame,
  PageHeader,
} from "@/components/layout/page-frame";
import { Button, buttonVariants } from "@/components/ui/button";
import { useMananQuery } from "@/lib/database/manan/client";
import {
  createPracticeSession,
  listAnswers,
  listCourses,
  listPapers,
  listPracticeSessions,
  listQuestions,
  listSources,
  listTopics,
} from "@/lib/database/manan/repositories";
import type {
  Answer,
  Course,
  Paper,
  PracticeSession,
  Question,
  Source,
  Topic,
} from "@/lib/database/manan/schema";
import { ERROR_KIND_BY_KIND } from "@/features/practice/services/errors";
import { formatShortDate } from "@/utils/dates";
import { cn } from "@/utils/cn";
import { ErrorMixPanel } from "./error-mix-panel";
import {
  buildPracticeQueue,
  summariseSession,
  weakestErrorKind,
  type QuestionWithMeta,
} from "./session-model";
import { Eyebrow, Panel, PanelHeader, Select } from "./ui";

const GenerateDialog = lazy(() =>
  import("./generate-dialog").then((module) => ({ default: module.GenerateDialog })),
);
const QuestionDialog = lazy(() =>
  import("./question-dialog").then((module) => ({ default: module.QuestionDialog })),
);
import { useAiKeyState } from "@/hooks/use-ai-key";

const SESSION_CAP = 20;

export function PracticeHub({
  initialCourseId,
  initialTopicId,
}: {
  initialCourseId: string | null;
  initialTopicId: string | null;
}) {
  const router = useRouter();
  const { hasKey } = useAiKeyState();

  const coursesQuery = useMananQuery<Course[]>(() => listCourses(), [], []);
  const questionsQuery = useMananQuery<Question[]>(() => listQuestions(), [], []);
  const papersQuery = useMananQuery<Paper[]>(() => listPapers(), [], []);
  const sourcesQuery = useMananQuery<Source[]>(() => listSources(), [], []);
  const sessionsQuery = useMananQuery<PracticeSession[]>(
    () => listPracticeSessions(),
    [],
    [],
  );
  const answersQuery = useMananQuery<Answer[]>(() => listAnswers(), [], []);
  const topicsQuery = useMananQuery<Record<string, Topic[]>>(async () => {
    const courses = await listCourses();
    const entries = await Promise.all(
      courses.map(async (course) => [course.id, await listTopics(course.id)] as const),
    );
    return Object.fromEntries(entries);
  }, [], {});

  const courses = coursesQuery.data;
  const questions = questionsQuery.data;
  const papers = papersQuery.data;
  const sources = sourcesQuery.data;
  const answers = answersQuery.data;
  const topicsByCourse = topicsQuery.data;

  const [courseId, setCourseId] = useState(initialCourseId ?? "");
  const [topicId, setTopicId] = useState(initialTopicId ?? "");
  const [marks, setMarks] = useState("");
  const [weak, setWeak] = useState(false);
  const [questionOpen, setQuestionOpen] = useState(false);
  const [generateOpen, setGenerateOpen] = useState(false);
  const [starting, setStarting] = useState(false);
  const [startError, setStartError] = useState<string | null>(null);

  const sourceByPaper = useMemo(
    () => new Map(papers.map((paper) => [paper.id, paper.sourceId])),
    [papers],
  );
  const questionsWithMeta: QuestionWithMeta[] = useMemo(
    () =>
      questions.map((question) => ({
        ...question,
        sourceId: question.paperId ? (sourceByPaper.get(question.paperId) ?? null) : null,
      })),
    [questions, sourceByPaper],
  );

  const topicNames = useMemo(() => {
    const map = new Map<string, string>();
    Object.values(topicsByCourse).forEach((topics) =>
      topics.forEach((topic) => map.set(topic.id, topic.title)),
    );
    return map;
  }, [topicsByCourse]);

  const courseNames = useMemo(
    () => new Map(courses.map((course) => [course.id, course.title])),
    [courses],
  );

  const filter = useMemo(
    () => ({
      courseId: courseId || null,
      topicId: topicId || null,
      marks: marks ? Number(marks) : null,
      weak,
    }),
    [courseId, topicId, marks, weak],
  );

  const queue = useMemo(
    () => buildPracticeQueue(questionsWithMeta, answers, filter),
    [questionsWithMeta, answers, filter],
  );

  const sessionQuestions = queue.questions.slice(0, SESSION_CAP);
  const sessionMarks = sessionQuestions.reduce((sum, question) => sum + question.marks, 0);
  const topics = courseId ? (topicsByCourse[courseId] ?? []) : [];
  const marksOptions = useMemo(
    () =>
      [...new Set(questionsWithMeta.map((question) => question.marks))].sort(
        (a, b) => a - b,
      ),
    [questionsWithMeta],
  );
  const topError = weakestErrorKind(answers);

  const syncUrl = useCallback((next: {
    courseId?: string;
    topicId?: string;
    marks?: string;
    weak?: boolean;
  }) => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams();
    const nextCourse = next.courseId ?? courseId;
    const nextTopic = next.topicId ?? topicId;
    const nextMarks = next.marks ?? marks;
    const nextWeak = next.weak ?? weak;
    if (nextCourse) params.set("courseId", nextCourse);
    if (nextTopic) params.set("topicId", nextTopic);
    if (nextMarks) params.set("marks", nextMarks);
    if (nextWeak) params.set("weak", "1");
    const query = params.toString();
    window.history.replaceState(null, "", query ? `/practice?${query}` : "/practice");
  }, [courseId, topicId, marks, weak]);

  async function startSession(questionIds: string[]) {
    if (questionIds.length === 0) return;
    setStarting(true);
    setStartError(null);
    try {
      const session = await createPracticeSession({
        courseId: courseId || questionsWithMeta.find((q) => q.id === questionIds[0])?.courseId || null,
        filter,
        questionIds: questionIds.slice(0, SESSION_CAP),
      });
      router.push(`/practice/${session.id}`);
    } catch {
      setStartError("The session could not be created. Try again.");
      setStarting(false);
    }
  }

  const loading =
    coursesQuery.loading || questionsQuery.loading || answersQuery.loading;

  const answersBySession = useMemo(() => {
    const map = new Map<string, Answer[]>();
    for (const answer of answers) {
      if (!answer.sessionId) continue;
      const list = map.get(answer.sessionId) ?? [];
      list.push(answer);
      map.set(answer.sessionId, list);
    }
    return map;
  }, [answers]);
  const questionById = useMemo(
    () => new Map(questionsWithMeta.map((question) => [question.id, question])),
    [questionsWithMeta],
  );

  return (
    <PageFrame wide>
      <PageHeader
        area="Practice"
        title="Practice"
        description="Answer your own questions, mark them against a rubric, and see which mistake keeps returning."
      />

      {courses.length > 0 ? (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
          <div className="min-w-0 space-y-6">
            {/* Builder */}
            <Panel className="overflow-hidden">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border/60 px-5 py-4">
                <div>
                  <Eyebrow>Build a session</Eyebrow>
                  <p className="mt-1.5 text-sm text-muted-foreground">
                    Filter your questions, then start. A session takes up to {SESSION_CAP}.
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-mono text-2xl font-medium tabular-nums">
                    {sessionQuestions.length}
                  </p>
                  <p className="text-2xs text-muted-foreground">
                    questions · {sessionMarks} marks
                  </p>
                </div>
              </div>

              <div className="grid gap-3 px-5 py-4 sm:grid-cols-2 lg:grid-cols-3">
                <div className="space-y-1.5">
                  <label className="text-2xs font-medium tracking-caps text-muted-foreground uppercase" htmlFor="filter-course">
                    Course
                  </label>
                  <Select
                    id="filter-course"
                    onChange={(event) => {
                      setCourseId(event.target.value);
                      setTopicId("");
                      syncUrl({ courseId: event.target.value, topicId: "", weak: false });
                    }}
                    value={courseId}
                  >
                    <option value="">All courses</option>
                    {courses.map((course) => (
                      <option key={course.id} value={course.id}>
                        {course.title}
                      </option>
                    ))}
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <label className="text-2xs font-medium tracking-caps text-muted-foreground uppercase" htmlFor="filter-topic">
                    Topic
                  </label>
                  <Select
                    disabled={!courseId}
                    id="filter-topic"
                    onChange={(event) => {
                      setTopicId(event.target.value);
                      syncUrl({ topicId: event.target.value });
                    }}
                    value={topicId}
                  >
                    <option value="">All topics</option>
                    {topics.map((topic) => (
                      <option key={topic.id} value={topic.id}>
                        {topic.title}
                      </option>
                    ))}
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <label className="text-2xs font-medium tracking-caps text-muted-foreground uppercase" htmlFor="filter-marks">
                    Marks
                  </label>
                  <Select
                    id="filter-marks"
                    onChange={(event) => {
                      setMarks(event.target.value);
                      syncUrl({ marks: event.target.value });
                    }}
                    value={marks}
                  >
                    <option value="">Any marks</option>
                    {marksOptions.map((value) => (
                      <option key={value} value={String(value)}>
                        {value} marks
                      </option>
                    ))}
                  </Select>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/60 px-5 py-4">
                <label className="flex cursor-pointer items-center gap-2 text-sm">
                  <input
                    checked={weak}
                    className="size-4 rounded border-input accent-[var(--primary)]"
                    id="filter-weak"
                    onChange={(event) => {
                      setWeak(event.target.checked);
                      syncUrl({ weak: event.target.checked });
                    }}
                    type="checkbox"
                  />
                  <span>Weakest error kinds</span>
                  {topError ? (
                    <span className="rounded-full border border-border/70 px-2 py-0.5 text-2xs text-muted-foreground">
                      {ERROR_KIND_BY_KIND[topError].label}
                    </span>
                  ) : (
                    <span className="text-2xs text-muted-foreground">needs tagged answers</span>
                  )}
                </label>
                <div className="flex items-center gap-2">
                  {(courseId || topicId || marks || weak) && (
                    <Button
                      className="min-h-11"
                      onClick={() => {
                        setCourseId("");
                        setTopicId("");
                        setMarks("");
                        setWeak(false);
                        window.history.replaceState(null, "", "/practice");
                      }}
                      size="sm"
                      variant="ghost"
                    >
                      Clear
                    </Button>
                  )}
                  <Button
                    className="min-h-11"
                    disabled={queue.questions.length === 0}
                    loading={starting}
                    onClick={() =>
                      void startSession(sessionQuestions.map((question) => question.id))
                    }
                    size="lg"
                  >
                    Start session
                    <ArrowRight aria-hidden="true" />
                  </Button>
                </div>
              </div>
              {startError ? (
                <p className="px-5 pb-4 text-xs text-destructive" role="alert">
                  {startError}
                </p>
              ) : null}
              {queue.questions.length === 0 && questions.length > 0 ? (
                <p className="border-t border-border/60 px-5 py-3 text-xs text-muted-foreground">
                  No question matches this filter. Clear it, or add a question to this topic.
                </p>
              ) : null}
            </Panel>

            {/* Question bank */}
            {loading ? (
              <Panel className="space-y-3 px-5 py-6" aria-busy="true" role="status">
                <span className="sr-only">Loading your questions</span>
                {[0, 1, 2].map((row) => (
                  <div className="h-14 animate-pulse rounded-lg bg-muted/60" key={row} />
                ))}
              </Panel>
            ) : questions.length === 0 ? (
              <EmptyPanel
                icon={PenLine}
                title="No questions yet"
                description="Manan ships no question bank. Add a past paper in Library, write a question yourself, or generate questions from one of your sources."
                note="Every AI-generated question is labelled and editable. Marking labels every AI mark as an estimate."
                action={
                  <div className="flex flex-wrap justify-center gap-2">
                    <Button
                      className="min-h-11"
                      onClick={() => setQuestionOpen(true)}
                      variant="outline"
                    >
                      Write a question
                    </Button>
                    <Button
                      className="min-h-11"
                      onClick={() => setGenerateOpen(true)}
                      variant="default"
                      disabled={sources.length === 0}
                    >
                      <FilePlus2 aria-hidden="true" />
                      Generate from a source
                    </Button>
                    {sources.length === 0 ? (
                      <p className="w-full text-xs text-muted-foreground">
                        Add a source in Library first — generation reads your own
                        material, not the open web.
                      </p>
                    ) : null}
                    <Link
                      className={buttonVariants({ variant: "ghost", className: "min-h-11" })}
                      href="/library"
                    >
                      Open Library
                    </Link>
                  </div>
                }
              />
            ) : (
              <Panel>
                <PanelHeader
                  detail={`${queue.questions.length} match the filter`}
                  title="Your questions"
                  action={
                    <Button
                      className="min-h-11"
                      onClick={() => setQuestionOpen(true)}
                      size="sm"
                      variant="outline"
                    >
                      <PenLine aria-hidden="true" />
                      Write
                    </Button>
                  }
                />
                <ul className="divide-y divide-border/60">
                  {queue.questions.slice(0, 12).map((question) => (
                    <li
                      className="group flex items-start gap-3 px-5 py-3.5 transition-colors duration-(--motion-micro) hover:bg-muted/30"
                      key={question.id}
                    >
                      <span className="mt-0.5 w-9 shrink-0 rounded-md border border-border/70 bg-background/70 py-1 text-center font-mono text-2xs text-muted-foreground tabular-nums">
                        {question.marks}m
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="line-clamp-2 text-sm leading-6 text-foreground">
                          {question.prompt}
                        </p>
                        <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-2xs text-muted-foreground">
                          <span>{courseNames.get(question.courseId) ?? "Course"}</span>
                          {question.topicId ? (
                            <span>· {topicNames.get(question.topicId) ?? "Topic"}</span>
                          ) : null}
                          <span className="rounded-full border border-border/70 px-1.5 py-0.5">
                            {question.origin === "generated" ? "Generated" : "Yours"}
                          </span>
                          {question.paperId ? (
                            <span className="inline-flex items-center gap-1">
                              <FileText aria-hidden="true" className="size-3" />
                              Paper
                            </span>
                          ) : null}
                        </p>
                      </div>
                      <Button
                        aria-label={`Practise this ${question.marks}-mark question`}
                        className="min-h-11 min-w-11 shrink-0 opacity-80 transition-opacity duration-(--motion-micro) group-hover:opacity-100"
                        onClick={() => void startSession([question.id])}
                        size="icon-sm"
                        variant="ghost"
                      >
                        <ChevronRight aria-hidden="true" />
                      </Button>
                    </li>
                  ))}
                </ul>
                {queue.questions.length > 12 ? (
                  <p className="border-t border-border/60 px-5 py-3 text-2xs text-muted-foreground">
                    Showing 12 of {queue.questions.length}. Start a session to work through them.
                  </p>
                ) : null}
                <div className="flex flex-wrap gap-2 border-t border-border/60 px-5 py-3">
                  <Button
                    className="min-h-11"
                    onClick={() => setQuestionOpen(true)}
                    size="sm"
                    variant="ghost"
                  >
                    Write a question
                  </Button>
                  <Button
                    className="min-h-11"
                    disabled={sources.length === 0}
                    onClick={() => setGenerateOpen(true)}
                    title="Needs hosted credits (BYO key does not cover generation)"
                    size="sm"
                    variant="ghost"
                  >
                    <FilePlus2 aria-hidden="true" />
                    Generate from a source
                  </Button>
                </div>
              </Panel>
            )}
          </div>

          {/* Side column */}
          <aside className="space-y-4 lg:sticky lg:top-20">
            <Panel className="px-4 py-4">
              <div className="flex items-center gap-2 text-primary">
                <Target aria-hidden="true" className="size-4" />
                <p className="text-2xs font-medium tracking-eyebrow uppercase">Marking</p>
              </div>
              <p className="mt-2 text-xs leading-5 text-muted-foreground">
                {hasKey
                  ? "A key is available. AI marks one item at a time against your rubric (up to 5 a day) and is always labelled an estimate."
                  : "No key in this session. You mark against the rubric yourself; that path always works."}{" "}
                Every mark can be overridden.
              </p>
              <p className="mt-1.5 text-2xs leading-5 text-muted-foreground">
                BYO keys cover basic chat/explain (20 a day) and single-item marking (5 a day).
                Bulk generation, full papers, agent actions and plan suggestions need hosted
                credits.
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-3">
                <Link
                  className="inline-flex min-h-11 items-center gap-1 text-xs text-primary underline-offset-4 hover:underline"
                  href="/settings"
                >
                  {hasKey ? "Provider settings" : "Add a key"}
                  <ArrowRight aria-hidden="true" className="size-3" />
                </Link>
                <Link
                  className="inline-flex min-h-11 items-center gap-1 text-xs text-primary underline-offset-4 hover:underline"
                  href="/billing"
                >
                  Hosted credits
                  <ArrowRight aria-hidden="true" className="size-3" />
                </Link>
              </div>
            </Panel>

            <Panel>
              <PanelHeader
                detail="Sessions are saved on this device"
                title="Recent sessions"
              />
              {sessionsQuery.data.length === 0 ? (
                <p className="px-5 py-5 text-xs leading-5 text-muted-foreground">
                  No session yet. Build one above and your progress will appear here.
                </p>
              ) : (
                <ul className="divide-y divide-border/60">
                  {sessionsQuery.data.slice(0, 4).map((session) => {
                    const sessionQuestions = session.questionIds
                      .map((id) => questionById.get(id))
                      .filter((question): question is QuestionWithMeta => Boolean(question));
                    const sessionAnswers = answersBySession.get(session.id) ?? [];
                    const summary = summariseSession(sessionQuestions, sessionAnswers);
                    return (
                      <li key={session.id}>
                        <Link
                          className="flex items-center gap-3 px-5 py-3 transition-colors duration-(--motion-micro) hover:bg-muted/30"
                          href={`/practice/${session.id}`}
                        >
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-xs font-medium">
                              {session.endedAt ? "Finished session" : "Session in progress"} ·{" "}
                              {formatShortDate(new Date(session.startedAt))}
                            </p>
                            <p className="mt-0.5 text-2xs text-muted-foreground">
                              {summary.answered} of {summary.total} answered
                              {summary.percent !== null ? ` · ${summary.percent}%` : ""}
                            </p>
                          </div>
                          <ChevronRight aria-hidden="true" className="size-3.5 text-muted-foreground" />
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              )}
            </Panel>

            <ErrorMixPanel answers={answers} />

            <Panel className="px-4 py-4">
              <div className="flex items-center gap-2">
                <BookOpen aria-hidden="true" className="size-4 text-muted-foreground" />
                <p className="text-xs font-medium">Where questions come from</p>
              </div>
              <ul className="mt-2 space-y-1.5 text-2xs leading-5 text-muted-foreground">
                <li>· Your own questions</li>
                <li>· Papers you import in Library</li>
                <li>· Generation from your sources, with hosted credits</li>
              </ul>
              <p className="mt-2 text-2xs leading-5 text-muted-foreground/80">
                Manan ships no authored question bank.
              </p>
            </Panel>
          </aside>
        </div>
      ) : loading ? (
        <Panel className="h-40 animate-pulse" />
      ) : (
        <EmptyPanel
          icon={BookOpen}
          title="Pick a course first"
          description="Practice belongs to a course. Choose your HSC courses, then the questions, papers and notes have a place to live."
          action={
            <Link className={cn(buttonVariants())} href="/courses">
              Choose courses
            </Link>
          }
        />
      )}

      {questionOpen ? (
        <Suspense fallback={null}>
          <QuestionDialog
            courses={courses}
            defaultCourseId={courseId || null}
            defaultTopicId={topicId || null}
            onCreated={() => setQuestionOpen(false)}
            onOpenChange={setQuestionOpen}
            open
            papers={papers}
            topicsByCourse={topicsByCourse}
          />
        </Suspense>
      ) : null}
      {generateOpen ? (
        <Suspense fallback={null}>
          <GenerateDialog
            courses={courses}
            defaultCourseId={courseId || null}
            onAdded={() => setGenerateOpen(false)}
            onOpenChange={setGenerateOpen}
            open
            sources={sources}
            topicsByCourse={topicsByCourse}
          />
        </Suspense>
      ) : null}
    </PageFrame>
  );
}
