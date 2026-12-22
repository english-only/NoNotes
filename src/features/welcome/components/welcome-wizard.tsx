"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  Check,
  CheckCircle2,
  GraduationCap,
  Plus,
  Target,
  Trash2,
} from "lucide-react";

import { PageFrame } from "@/components/layout/page-frame";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { useMananQuery } from "@/lib/database/manan/client";
import { addCourse, listCourses } from "@/lib/database/manan/repositories";
import { useSettings } from "@/lib/database/manan/settings";
import { getCourse } from "@/features/courses/services/curriculum/catalogue";
import { addExam } from "@/lib/domain/exams";
import { dateKey, formatShortDate, parseDateKey } from "@/utils/dates";
import { cn } from "@/utils/cn";
import { cohortOptions, courseToAddInput } from "@/features/courses/components/course-data";
import { CoursePicker } from "@/features/courses/components/course-picker";

type StepId = 1 | 2 | 3 | 4;

const STEPS: Array<{ id: StepId; title: string; body: string }> = [
  { id: 1, title: "Pick courses", body: "From the HSC catalogue." },
  { id: 2, title: "Set a daily goal", body: "Minutes a day. 90 is a good start." },
  { id: 3, title: "Add exams", body: "Optional. Feeds the countdown." },
  { id: 4, title: "Syllabus", body: "Optional. Built-in trees are ready." },
];

type DraftExam = { courseSlug: string; title: string; date: string };

export function WelcomeWizard() {
  const router = useRouter();
  const { push } = useToast();
  const { settings, loading: settingsLoading, update } = useSettings();
  const { data: courses } = useMananQuery(listCourses, [], []);

  const [step, setStep] = useState<StepId>(1);
  const [editing, setEditing] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [cohortYear, setCohortYear] = useState<number | null>(null);
  const [goal, setGoal] = useState<number | null>(null);
  const [drafts, setDrafts] = useState<DraftExam[]>([]);
  const [examCourse, setExamCourse] = useState("");
  const [examTitle, setExamTitle] = useState("");
  const [examDate, setExamDate] = useState("");
  const [saving, setSaving] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const initialised = useRef(false);

  useEffect(() => {
    if (initialised.current || settingsLoading) return;
    initialised.current = true;
    setCohortYear(settings.cohortYear);
    setGoal(settings.dailyGoal);
  }, [settingsLoading, settings.cohortYear, settings.dailyGoal]);

  const existingCodes = useMemo(() => new Set(courses.map((course) => course.code)), [courses]);
  const year = cohortYear ?? settings.cohortYear;
  const dailyGoal = goal ?? settings.dailyGoal;
  const started = !settingsLoading && settings.onboardingDone && !editing;
  const saveLabel = selected.size === 0 ? "Save setup" : "Start with today";

  function toggleCourse(slug: string) {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(slug)) next.delete(slug);
      else next.add(slug);
      return next;
    });
  }

  async function finish(includeExams: boolean) {
    if (saving) return;
    if (selected.size === 0 && !editing) {
      setError("Pick at least one course first.");
      setStep(1);
      return;
    }
    setSaving(true);
    setError(null);
    const created = new Map<string, string>();
    for (const course of courses) created.set(course.code, course.id);

    try {
      const toAdd = [...selected].filter((slug) => !existingCodes.has(slug));
      setProgress({ done: 0, total: toAdd.length });
      let done = 0;
      for (const slug of toAdd) {
        const course = getCourse(slug);
        if (!course) continue;
        const input = courseToAddInput(course, year);
        if (!input) continue;
        const row = await addCourse(input);
        created.set(slug, row.id);
        done += 1;
        setProgress({ done, total: toAdd.length });
      }

      if (includeExams) {
        for (const draft of drafts) {
          const courseId = created.get(draft.courseSlug);
          if (!courseId) continue;
          try {
            await addExam({ courseId, title: draft.title, date: draft.date });
          } catch (examError) {
            push({
              title: "One exam was not saved",
              description:
                examError instanceof Error ? examError.message : "Check the date.",
              tone: "warning",
            });
          }
        }
      }

      await update({
        cohortYear: year,
        dailyGoal,
        onboardingDone: true,
      });
      push({
        title: toAdd.length ? "Your study year is ready" : "Setup saved",
        description: "Today now uses your courses, goal and exams.",
        tone: "success",
      });
      router.push("/today");
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Setup could not finish. Your choices are still here; try again.",
      );
    } finally {
      setSaving(false);
      setProgress(null);
    }
  }

  function addDraft(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (!examCourse) {
      setError("Choose the course for this exam.");
      return;
    }
    if (!examDate) {
      setError("Choose the exam date.");
      return;
    }
    if (examDate < dateKey()) {
      setError("The exam date is in the past.");
      return;
    }
    setDrafts((current) => [
      ...current,
      { courseSlug: examCourse, title: examTitle.trim() || "Exam", date: examDate },
    ]);
    setExamTitle("");
    setExamDate("");
  }

  if (started) {
    return (
      <PageFrame>
        <section className="relative mx-auto max-w-2xl overflow-hidden rounded-2xl border border-border/70 bg-card/50 px-6 py-12 text-center sm:px-10">
          <span
            aria-hidden="true"
            className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-transparent via-primary/60 to-transparent"
          />
          <div className="mx-auto flex size-12 items-center justify-center rounded-full border border-success/30 bg-success/10 text-success">
            <CheckCircle2 aria-hidden="true" className="size-6" />
          </div>
          <h1 className="mt-5 font-heading text-3xl font-semibold tracking-[-0.03em]">
            You&rsquo;re set up.
          </h1>
          <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted-foreground">
            {courses.length === 1
              ? "One course is ready."
              : `${courses.length} courses are ready.`}{" "}
            Today shows the day&rsquo;s plan; Courses holds the topic trees;
            Library holds everything you write or bring in.
          </p>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-2">
            <Link className={cn(buttonVariants(), "h-9 px-4")} href="/today">
              Go to Today
              <ArrowRight aria-hidden="true" />
            </Link>
            <Link className={buttonVariants({ variant: "outline" })} href="/courses">
              Open Courses
            </Link>
            <Button
              onClick={() => {
                setEditing(true);
                setStep(1);
                setSelected(new Set());
              }}
              variant="ghost"
            >
              <Plus aria-hidden="true" />
              Add another course
            </Button>
          </div>
        </section>
      </PageFrame>
    );
  }

  return (
    <PageFrame wide>
      <div className="mx-auto grid w-full max-w-6xl gap-8 lg:grid-cols-[260px_minmax(0,1fr)] lg:items-start">
        <aside className="lg:sticky lg:top-24">
          <p className="text-xs font-medium tracking-eyebrow text-primary uppercase">
            First run
          </p>
          <h1 className="mt-2 font-heading text-3xl font-semibold tracking-[-0.03em] text-balance">
            Set up your study year.
          </h1>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            Four short steps. After step two you can start today; the rest can wait.
          </p>

          <ol className="mt-7 space-y-1">
            {STEPS.map((item) => {
              const active = step === item.id;
              const done = step > item.id;
              return (
                <li key={item.id}>
                  <button
                    aria-current={active ? "step" : undefined}
                    className={cn(
                      "flex min-h-11 w-full items-start gap-3 rounded-lg border px-3 py-2 text-left transition-colors duration-(--motion-micro)",
                      active
                        ? "border-saffron/50 bg-accent/50"
                        : "border-transparent hover:bg-muted/40",
                    )}
                    onClick={() => {
                      if (item.id === 1) setStep(1);
                      else if (selected.size > 0 || editing) setStep(item.id);
                    }}
                    type="button"
                  >
                    <span
                      className={cn(
                        "mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full border font-mono text-2xs tabular-nums",
                        done
                          ? "border-success/40 bg-success/10 text-success"
                          : active
                            ? "border-primary bg-primary text-primary-foreground"
                            : "border-border text-muted-foreground",
                      )}
                    >
                      {done ? <Check className="size-3" strokeWidth={3} /> : item.id}
                    </span>
                    <span>
                      <span
                        className={cn(
                          "block text-sm font-medium",
                          active ? "text-foreground" : "text-muted-foreground",
                        )}
                      >
                        {item.title}
                      </span>
                      <span className="mt-0.5 block text-2xs leading-4 text-muted-foreground">
                        {item.body}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>

          <p className="mt-6 border-t border-border/60 pt-4 text-2xs leading-5 text-muted-foreground">
            Nothing is written until you finish. Leaving at step one leaves no
            course records.
          </p>
        </aside>

        <section className="min-w-0 overflow-hidden rounded-2xl border border-border/70 bg-card/50">
          <div className="flex items-center justify-between gap-3 border-b border-border/60 bg-muted/30 px-5 py-3">
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              {step === 1 ? <GraduationCap aria-hidden="true" className="size-4" /> : null}
              {step === 2 ? <Target aria-hidden="true" className="size-4" /> : null}
              {step >= 3 ? <CalendarDays aria-hidden="true" className="size-4" /> : null}
              Step {step} of 4
            </div>
            <span className="font-mono text-2xs tabular-nums text-muted-foreground">
              {year} HSC
            </span>
          </div>

          {step === 1 ? (
            <div className="flex flex-col gap-4 p-5 sm:p-6">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                <div>
                  <h2 className="font-heading text-xl font-semibold tracking-[-0.02em]">
                    Which courses are you studying?
                  </h2>
                  <p className="mt-1 text-xs leading-5 text-muted-foreground">
                    Each course brings its syllabus structure and topic tree. You
                    can add more later.
                  </p>
                </div>
                <div className="shrink-0">
                  <label
                    className="block text-2xs text-muted-foreground"
                    htmlFor="cohort-year"
                  >
                    HSC cohort
                  </label>
                  <select
                    className="mt-1 h-8 rounded-lg border border-input bg-background px-2 text-xs text-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
                    id="cohort-year"
                    onChange={(event) => setCohortYear(Number(event.target.value))}
                    value={year}
                  >
                    {cohortOptions().map((option) => (
                      <option key={option} value={option}>
                        HSC {option}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="h-[min(56dvh,520px)] min-h-0 overflow-hidden">
                <CoursePicker
                  cohortYear={year}
                  existingCodes={existingCodes}
                  onToggle={toggleCourse}
                  selected={selected}
                />
              </div>

              {error ? (
                <p
                  className="rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive"
                  role="alert"
                >
                  {error}
                </p>
              ) : null}

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/60 pt-4">
                <Link
                  className="text-xs text-muted-foreground transition-colors hover:text-foreground"
                  href="/today"
                >
                  Cancel and go to Today
                </Link>
                <Button
                  disabled={selected.size === 0}
                  onClick={() => setStep(2)}
                  type="button"
                >
                  Continue
                  <ArrowRight aria-hidden="true" />
                </Button>
              </div>
            </div>
          ) : null}

          {step === 2 ? (
            <div className="flex flex-col gap-6 p-5 sm:p-6">
              <div>
                <h2 className="font-heading text-xl font-semibold tracking-[-0.02em]">
                  How long is a normal study day?
                </h2>
                <p className="mt-1 text-xs leading-5 text-muted-foreground">
                  Today proposes a session from this number. You can always make
                  a day shorter or longer.
                </p>
              </div>

              <div className="rounded-xl border border-border/70 bg-background/50 px-5 py-8 text-center">
                <p className="font-mono text-6xl leading-none tabular-nums text-foreground">
                  {dailyGoal}
                </p>
                <p className="mt-2 text-xs text-muted-foreground">minutes a day</p>
                <div className="mt-6 flex items-center justify-center gap-2">
                  <Button
                    aria-label="Subtract 15 minutes"
                    className="min-h-11 min-w-11"
                    disabled={dailyGoal <= 15}
                    onClick={() => setGoal(Math.max(15, dailyGoal - 15))}
                    size="icon"
                    variant="outline"
                  >
                    −
                  </Button>
                  <input
                    aria-label="Daily goal in minutes"
                    className="w-full max-w-sm accent-[var(--primary)]"
                    max={480}
                    min={15}
                    onChange={(event) => setGoal(Number(event.target.value))}
                    step={15}
                    type="range"
                    value={dailyGoal}
                  />
                  <Button
                    aria-label="Add 15 minutes"
                    className="min-h-11 min-w-11"
                    disabled={dailyGoal >= 480}
                    onClick={() => setGoal(Math.min(480, dailyGoal + 15))}
                    size="icon"
                    variant="outline"
                  >
                    +
                  </Button>
                </div>
                <div className="mt-4 flex flex-wrap justify-center gap-1.5">
                  {[45, 90, 120, 180].map((option) => (
                    <Button
                      aria-pressed={dailyGoal === option}
                      className="min-h-11"
                      key={option}
                      onClick={() => setGoal(option)}
                      size="sm"
                      variant={dailyGoal === option ? "secondary" : "ghost"}
                    >
                      {option} min
                    </Button>
                  ))}
                </div>
              </div>

              {error ? (
                <p className="text-sm text-destructive" role="alert">
                  {error}
                </p>
              ) : null}

              {saving ? (
                <p aria-live="polite" className="text-xs text-muted-foreground">
                  {progress
                    ? `Adding ${progress.done} of ${progress.total} courses…`
                    : "Saving your setup…"}
                </p>
              ) : null}

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/60 pt-4">
                <Button
                  className="min-h-11"
                  onClick={() => setStep(1)}
                  type="button"
                  variant="ghost"
                >
                  <ArrowLeft aria-hidden="true" />
                  Back
                </Button>
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    className="min-h-11"
                    onClick={() => setStep(3)}
                    type="button"
                    variant="outline"
                  >
                    Add exams too
                  </Button>
                  <Button
                    className="min-h-11"
                    loading={saving}
                    onClick={() => void finish(false)}
                    type="button"
                  >
                    {saveLabel}
                    <ArrowRight aria-hidden="true" />
                  </Button>
                </div>
              </div>
            </div>
          ) : null}

          {step === 3 ? (
            <div className="flex flex-col gap-5 p-5 sm:p-6">
              <div>
                <h2 className="font-heading text-xl font-semibold tracking-[-0.02em]">
                  When are your exams?
                </h2>
                <p className="mt-1 text-xs leading-5 text-muted-foreground">
                  Optional. The nearest exam becomes the countdown on Today and Plan.
                </p>
              </div>

              {drafts.length > 0 ? (
                <ul className="divide-y divide-border/60 overflow-hidden rounded-xl border border-border/70">
                  {drafts.map((draft, index) => (
                    <li
                      className="flex items-center gap-3 px-4 py-2.5"
                      key={`${draft.courseSlug}-${draft.date}-${index}`}
                    >
                      <span
                        aria-hidden="true"
                        className="size-1.5 shrink-0 rounded-full bg-saffron"
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-medium">{draft.title}</span>
                        <span className="block text-xs text-muted-foreground">
                          {getCourse(draft.courseSlug)?.title ?? draft.courseSlug} ·{" "}
                          {formatShortDate(parseDateKey(draft.date))}
                        </span>
                      </span>
                      <Button
                        aria-label={`Remove ${draft.title}`}
                        className="min-h-11 min-w-11"
                        onClick={() =>
                          setDrafts((current) =>
                            current.filter((_, itemIndex) => itemIndex !== index),
                          )
                        }
                        size="icon-sm"
                        type="button"
                        variant="ghost"
                      >
                        <Trash2 aria-hidden="true" />
                      </Button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="rounded-lg border border-dashed border-border px-4 py-6 text-center text-xs text-muted-foreground">
                  No exams yet. You can add them later on Plan.
                </p>
              )}

              <form
                className="grid gap-3 rounded-xl border border-border/70 bg-background/40 p-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end"
                onSubmit={addDraft}
              >
                <div className="flex flex-col gap-1.5">
                  <label className="text-2xs text-muted-foreground" htmlFor="exam-course">
                    Course
                  </label>
                  <select
                    className="min-h-11 rounded-lg border border-input bg-background px-2 text-sm text-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
                    id="exam-course"
                    onChange={(event) => setExamCourse(event.target.value)}
                    value={examCourse}
                  >
                    <option value="">Choose a course</option>
                    {[...selected].map((slug) => (
                      <option key={slug} value={slug}>
                        {getCourse(slug)?.title ?? slug}
                      </option>
                    ))}
                    {[...existingCodes].map((code) => (
                      <option key={code} value={code}>
                        {getCourse(code)?.title ?? code}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex flex-col gap-1.5">
                  <label className="text-2xs text-muted-foreground" htmlFor="exam-title">
                    Paper
                  </label>
                  <Input
                    id="exam-title"
                    onChange={(event) => setExamTitle(event.target.value)}
                    placeholder="Trial HSC paper"
                    value={examTitle}
                  />
                </div>
                <div className="flex items-end gap-2">
                  <div className="flex flex-col gap-1.5">
                    <label className="text-2xs text-muted-foreground" htmlFor="exam-date">
                      Date
                    </label>
                    <Input
                      id="exam-date"
                      min={dateKey()}
                      onChange={(event) => setExamDate(event.target.value)}
                      type="date"
                      value={examDate}
                    />
                  </div>
                  <Button
                    aria-label="Add this exam"
                    className="min-h-11 min-w-11"
                    size="icon"
                    type="submit"
                    variant="outline"
                  >
                    <Plus aria-hidden="true" />
                  </Button>
                </div>
              </form>

              {error ? (
                <p className="text-sm text-destructive" role="alert">
                  {error}
                </p>
              ) : null}

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/60 pt-4">
                <Button
                  className="min-h-11"
                  onClick={() => setStep(2)}
                  type="button"
                  variant="ghost"
                >
                  <ArrowLeft aria-hidden="true" />
                  Back
                </Button>
                <div className="flex items-center gap-2">
                  <Button
                    className="min-h-11"
                    onClick={() => setStep(4)}
                    type="button"
                    variant="outline"
                  >
                    Next
                  </Button>
                  <Button
                    className="min-h-11"
                    loading={saving}
                    onClick={() => void finish(true)}
                    type="button"
                  >
                    Save and open Today
                    <ArrowRight aria-hidden="true" />
                  </Button>
                </div>
              </div>
            </div>
          ) : null}

          {step === 4 ? (
            <div className="flex flex-col gap-5 p-5 sm:p-6">
              <div>
                <h2 className="font-heading text-xl font-semibold tracking-[-0.02em]">
                  Bring your own syllabus.
                </h2>
                <p className="mt-1 text-xs leading-5 text-muted-foreground">
                  Optional. Your course already has a topic tree in Manan&rsquo;s own
                  words; the official document adds the content points.
                </p>
              </div>

              <div className="rounded-xl border border-border/70 bg-background/40 p-5">
                <p className="text-sm font-medium">Import a syllabus file</p>
                <p className="mt-1 text-xs leading-5 text-muted-foreground">
                  Local syllabus parsing is not in 1.0. A wrong parse is worse than
                  no parse, so the feature ships dark until it meets its accuracy
                  bar. Your topics and coverage work without it.
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button className="min-h-11" disabled type="button" variant="outline">
                    Import a file
                  </Button>
                  <Link
                    className={buttonVariants({ variant: "ghost", className: "min-h-11" })}
                    href="https://curriculum.nsw.edu.au/"
                    rel="noreferrer noopener"
                    target="_blank"
                  >
                    Open the NESA syllabus site
                  </Link>
                </div>
              </div>

              <p className="rounded-lg border border-saffron/30 bg-accent/40 px-3 py-2 text-xs leading-5 text-accent-foreground">
                Manan ships no NESA text. It links out to the official documents
                and keeps your own material on this device.
              </p>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/60 pt-4">
                <Button
                  className="min-h-11"
                  onClick={() => setStep(3)}
                  type="button"
                  variant="ghost"
                >
                  <ArrowLeft aria-hidden="true" />
                  Back
                </Button>
                <Button
                  className="min-h-11"
                  loading={saving}
                  onClick={() => void finish(true)}
                  type="button"
                >
                  Finish setup
                  <ArrowRight aria-hidden="true" />
                </Button>
              </div>
            </div>
          ) : null}
        </section>
      </div>
    </PageFrame>
  );
}
