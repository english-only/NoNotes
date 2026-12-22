"use client";

import {
  ArrowLeft,
  ArrowRight,
  FileText,
  Loader2,
  Plus,
  ScanLine,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { useToast } from "@/components/ui/toast";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { addPaper, addQuestions, addSource } from "@/lib/database/manan/repositories";
import type { Course, PageAnchor, QuestionType } from "@/lib/database/manan/schema";
import {
  criteriaForQuestion,
  emptyStructure,
  normalizeStructure,
  parsePaperStructure,
  suggestedPaperTitle,
  type PaperQuestionDraft,
  type PaperStructure,
} from "@/features/exams/services/paper";
import { savePaperStructure } from "@/features/exams/services/store";
import { cn } from "@/utils/cn";
import { Field, Panel } from "./exam-ui";

type Mode = "pdf" | "text" | "manual";
type Stage = "source" | "review";

const TYPE_OPTIONS: Array<{ value: QuestionType; label: string }> = [
  { value: "mc", label: "Multiple choice" },
  { value: "short", label: "Short answer" },
  { value: "extended", label: "Extended response" },
];

export function PaperImportDialog({
  open,
  onOpenChange,
  courses,
  defaultCourseId,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  courses: Course[];
  defaultCourseId?: string;
  onCreated: () => void;
}) {
  const { push } = useToast();
  const [stage, setStage] = useState<Stage>("source");
  const [mode, setMode] = useState<Mode>("pdf");
  const [courseId, setCourseId] = useState(defaultCourseId ?? courses[0]?.id ?? "");
  const [structure, setStructure] = useState<PaperStructure>(() => emptyStructure());
  const [text, setText] = useState("");
  const [pages, setPages] = useState<string[]>([]);
  const [anchors, setAnchors] = useState<PageAnchor[]>([]);
  const [fileName, setFileName] = useState<string | null>(null);
  const [reading, setReading] = useState<{ done: number; total: number } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(
    () => () => {
      abortRef.current?.abort();
    },
    [],
  );

  // A fresh open resets the import wizard; the dialog stays mounted while
  // closed so an in-flight parse can be aborted.
  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    if (!open) {
      abortRef.current?.abort();
      return;
    }
    setStage("source");
    setMode("pdf");
    setCourseId(defaultCourseId ?? courses[0]?.id ?? "");
    setStructure(emptyStructure());
    setText("");
    setPages([]);
    setAnchors([]);
    setFileName(null);
    setReading(null);
    setBusy(null);
    setError(null);
  }, [open, defaultCourseId, courses]);
  /* eslint-enable react-hooks/set-state-in-effect */

  const totalMarks = structure.sections
    .flatMap((section) => section.questions)
    .reduce((sum, question) => sum + question.marks, 0);
  const totalQuestions = structure.sections.reduce(
    (sum, section) => sum + section.questions.length,
    0,
  );

  function applyParsed(parsed: PaperStructure, fallbackTitle: string) {
    setStructure({
      ...parsed,
      title: parsed.title || suggestedPaperTitle(fallbackTitle),
      durationMinutes: parsed.durationMinutes >= 5 ? parsed.durationMinutes : 120,
    });
  }

  async function handleFile(file: File) {
    setError(null);
    const controller = new AbortController();
    abortRef.current = controller;
    setReading({ done: 0, total: 0 });
    setFileName(file.name);
    try {
      const { readPdf } = await import("@/features/library/services/pdf");
      const result = await readPdf(file, {
        signal: controller.signal,
        onProgress: (done, total) => setReading({ done, total }),
      });
      setPages(result.pages);
      setAnchors(result.anchors);
      setText(result.text);
      applyParsed(parsePaperStructure(result.pages, file.name), file.name);
      setStage("review");
    } catch (cause) {
      if (cause instanceof DOMException && cause.name === "AbortError") {
        push({ title: "Reading cancelled", description: "No part of the file was saved." });
      } else {
        setError(cause instanceof Error ? cause.message : "The PDF could not be read.");
      }
    } finally {
      setReading(null);
      abortRef.current = null;
    }
  }

  function continueFromSource() {
    setError(null);
    if (!courseId) {
      setError("Choose the course this paper belongs to.");
      return;
    }
    if (mode === "text") {
      if (text.trim().length < 20) {
        setError("Paste the paper text first. Twenty characters is the minimum.");
        return;
      }
      setPages([text]);
      setAnchors([]);
      applyParsed(parsePaperStructure([text]), structure.title);
      setStage("review");
      return;
    }
    if (mode === "manual") {
      setPages([]);
      setAnchors([]);
      setText("");
      setStructure({
        ...emptyStructure(structure.title || "Untitled paper"),
        title: structure.title || "Untitled paper",
        durationMinutes: structure.durationMinutes || 120,
      });
      setStage("review");
      return;
    }
    setError("Choose a PDF file first, or switch to pasted text.");
  }

  function patchStructure(patch: Partial<PaperStructure>) {
    setStructure((current) => ({ ...current, ...patch }));
  }

  function patchQuestion(
    sectionId: string,
    questionId: string,
    patch: Partial<PaperQuestionDraft>,
  ) {
    setStructure((current) => ({
      ...current,
      sections: current.sections.map((section) =>
        section.id !== sectionId
          ? section
          : {
              ...section,
              questions: section.questions.map((question) =>
                question.id === questionId ? { ...question, ...patch } : question,
              ),
            },
      ),
    }));
  }

  function removeQuestion(sectionId: string, questionId: string) {
    setStructure((current) => ({
      ...current,
      sections: current.sections.map((section) =>
        section.id === sectionId
          ? {
              ...section,
              questions: section.questions.filter((question) => question.id !== questionId),
            }
          : section,
      ),
    }));
  }

  function addQuestion(sectionId: string) {
    setStructure((current) => ({
      ...current,
      sections: current.sections.map((section) =>
        section.id === sectionId
          ? {
              ...section,
              questions: [
                ...section.questions,
                {
                  id: `new-${Date.now()}-${section.questions.length}`,
                  number: String(totalQuestions + 1),
                  prompt: "",
                  marks: section.questions.at(-1)?.marks ?? 3,
                  type: "short",
                  sectionTitle: section.title,
                  modelAnswer: null,
                },
              ],
            }
          : section,
      ),
    }));
  }

  function addSection() {
    setStructure((current) => ({
      ...current,
      sections: [
        ...current.sections,
        {
          id: `section-${Date.now()}`,
          title: `Section ${current.sections.length + 1}`,
          instructions: "",
          questions: [],
        },
      ],
    }));
  }

  async function createPaper() {
    setError(null);
    if (!courseId) {
      setError("Choose the course this paper belongs to.");
      return;
    }
    const normalized = normalizeStructure(structure);
    const usable = normalized.sections
      .flatMap((section) => section.questions)
      .filter((question) => question.prompt.trim().length >= 4);
    if (!usable.length) {
      setError("Add at least one question with a prompt.");
      return;
    }
    const cleaned: PaperStructure = {
      ...normalized,
      sections: normalized.sections
        .map((section) => ({
          ...section,
          questions: section.questions.filter((question) => question.prompt.trim().length >= 4),
        }))
        .filter((section) => section.questions.length > 0),
    };

    try {
      let sourceId: string | null = null;
      if (text.trim()) {
        setBusy("Saving the paper text on this device…");
        const result = await addSource({
          courseId,
          title: cleaned.title,
          kind: mode === "pdf" ? "pdf" : "text",
          text,
          pageAnchors: anchors,
          pageCount: pages.length,
          originalName: fileName,
        });
        sourceId = result.source.id;
        if (result.duplicate) {
          push({
            title: "That text was already in the Library",
            description: "The paper is linked to your existing source.",
          });
        }
      }

      setBusy("Creating the paper…");
      const paper = await addPaper({
        courseId,
        title: cleaned.title,
        year: cleaned.year,
        sourceId,
        pageCount: pages.length,
      });

      setBusy(`Adding ${usable.length} questions…`);
      await addQuestions(
        cleaned.sections.flatMap((section) =>
          section.questions.map((question) => ({
            courseId,
            paperId: paper.id,
            prompt: question.prompt,
            type: question.type,
            marks: question.marks,
            criteria: criteriaForQuestion(question.marks, question.prompt),
            modelAnswer: question.modelAnswer,
            origin: "imported" as const,
          })),
        ),
      );

      await savePaperStructure(paper.id, cleaned);
      const cleanedTotal = cleaned.sections
        .flatMap((section) => section.questions)
        .reduce((sum, question) => sum + question.marks, 0);
      push({
        title: "Paper added",
        description: `${usable.length} questions, ${cleanedTotal} marks. Ready to sit.`,
        tone: "success",
      });
      onCreated();
      onOpenChange(false);
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "The paper could not be saved. Nothing partial was kept.",
      );
    } finally {
      setBusy(null);
    }
  }

  return (
    <Dialog onOpenChange={(next) => (busy ? undefined : onOpenChange(next))} open={open}>
      <DialogContent className="max-h-[88dvh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>{stage === "source" ? "Add a paper" : "Check the paper"}</DialogTitle>
          <DialogDescription>
            {stage === "source"
              ? "A PDF is read on this device. Nothing is uploaded, and NESA text is never shipped with Manan."
              : "Correct anything the parse got wrong before the paper is created. Nothing is saved yet."}
          </DialogDescription>
        </DialogHeader>

        {stage === "source" ? (
          <div className="grid gap-5">
            {courses.length === 0 ? (
              <p className="rounded-lg border border-warning/30 bg-warning/[0.07] px-3 py-2.5 text-sm text-foreground" role="status">
                Add a course first. A paper belongs to a course.
              </p>
            ) : null}

            <Field htmlFor="paper-course" label="Course">
              <select
                className="h-9 w-full rounded-lg border border-input bg-transparent px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
                id="paper-course"
                onChange={(event) => setCourseId(event.target.value)}
                value={courseId}
              >
                {courses.map((course) => (
                  <option key={course.id} value={course.id}>
                    {course.title}
                  </option>
                ))}
              </select>
            </Field>

            <Field htmlFor="paper-title-source" label="Working title">
              <Input
                id="paper-title-source"
                onChange={(event) => patchStructure({ title: event.target.value })}
                placeholder={fileName ? suggestedPaperTitle(fileName) : "Trial HSC paper"}
                value={structure.title === "Untitled paper" ? "" : structure.title}
              />
            </Field>

            <div>
              <p className="text-xs font-medium">Where does the paper come from?</p>
              <div className="mt-2 grid gap-2 sm:grid-cols-3" role="tablist">
                {(
                  [
                    { value: "pdf", label: "Upload a PDF", icon: Upload },
                    { value: "text", label: "Paste the text", icon: FileText },
                    { value: "manual", label: "Type it in", icon: ScanLine },
                  ] as const
                ).map(({ value, label, icon: Icon }) => (
                  <button
                    aria-selected={mode === value}
                    className={cn(
                      "flex items-center gap-2 rounded-lg border px-3 py-2.5 text-left text-xs font-medium transition-[color,background-color,border-color] duration-(--motion-micro)",
                      mode === value
                        ? "border-primary/40 bg-primary/[0.07] text-foreground"
                        : "border-border/70 text-muted-foreground hover:border-foreground/25 hover:text-foreground",
                    )}
                    key={value}
                    onClick={() => {
                      setMode(value);
                      setError(null);
                    }}
                    role="tab"
                    type="button"
                  >
                    <Icon aria-hidden="true" className="size-4 shrink-0 text-primary" />
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {mode === "pdf" ? (
              <Panel className="px-4 py-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-medium">Past paper PDF</p>
                    <p className="mt-0.5 text-2xs leading-5 text-muted-foreground">
                      Parsed page by page on this device. The original file is not uploaded or kept.
                    </p>
                  </div>
                  <label
                    className={cn(
                      "inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-border bg-background px-2.5 text-xs font-medium transition-colors duration-(--motion-micro) hover:bg-muted",
                      reading ? "pointer-events-none opacity-60" : "",
                    )}
                    htmlFor="paper-file"
                  >
                    <Upload aria-hidden="true" className="size-3.5" />
                    {fileName ? "Choose another" : "Choose a PDF"}
                  </label>
                  <input
                    accept="application/pdf"
                    className="sr-only"
                    id="paper-file"
                    onChange={(event) => {
                      const file = event.target.files?.[0];
                      if (file) void handleFile(file);
                      event.target.value = "";
                    }}
                    type="file"
                  />
                </div>

                {fileName ? (
                  <p className="mt-3 truncate font-mono text-2xs text-muted-foreground">{fileName}</p>
                ) : null}

                {reading ? (
                  <div className="mt-4" role="status">
                    <div className="flex items-center justify-between gap-3 text-2xs text-muted-foreground">
                      <span>
                        Reading page {(reading.done || 1).toLocaleString()} of{" "}
                        {reading.total || "…"}
                      </span>
                      <button
                        className="inline-flex items-center gap-1 rounded px-1 py-0.5 text-foreground hover:text-primary"
                        onClick={() => abortRef.current?.abort()}
                        type="button"
                      >
                        <X aria-hidden="true" className="size-3" />
                        Cancel
                      </button>
                    </div>
                    <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-border/70">
                      <div
                        className="h-full rounded-full bg-primary transition-[width] duration-(--motion-short)"
                        style={{
                          width: `${
                            reading.total ? Math.round((reading.done / reading.total) * 100) : 8
                          }%`,
                        }}
                      />
                    </div>
                  </div>
                ) : null}
              </Panel>
            ) : null}

            {mode === "text" ? (
              <Field
                hint="The paper text is split into questions on paragraph and number boundaries. You check the result next."
                htmlFor="paper-text"
                label="Paper text"
              >
                <Textarea
                  className="min-h-48 font-mono text-xs leading-6"
                  id="paper-text"
                  onChange={(event) => setText(event.target.value)}
                  placeholder={"Section I\n\n1. Define the term … (3 marks)\n2. Explain … (5 marks)"}
                  value={text}
                />
              </Field>
            ) : null}

            {mode === "manual" ? (
              <p className="rounded-lg border border-border/70 bg-muted/40 px-3 py-2.5 text-xs leading-5 text-muted-foreground">
                You will add each question by hand. This is the honest path when the paper is a
                scan, or when it is a school paper you only have on paper.
              </p>
            ) : null}

            {error ? (
              <p className="rounded-lg border border-destructive/30 bg-destructive/[0.06] px-3 py-2 text-xs text-destructive" role="alert">
                {error}
              </p>
            ) : null}
          </div>
        ) : (
          <div className="grid gap-5">
            <div className="flex items-center justify-between gap-3">
              <Button
                onClick={() => {
                  setStage("source");
                  setError(null);
                }}
                size="sm"
                variant="ghost"
              >
                <ArrowLeft aria-hidden="true" />
                Back
              </Button>
              <p className="font-mono text-2xs tabular-nums text-muted-foreground">
                {totalQuestions} questions · {totalMarks} marks
              </p>
            </div>

            <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_7rem_7rem]">
              <Field htmlFor="paper-title" label="Paper title">
                <Input
                  id="paper-title"
                  onChange={(event) => patchStructure({ title: event.target.value })}
                  value={structure.title}
                />
              </Field>
              <Field htmlFor="paper-year" label="Year">
                <Input
                  id="paper-year"
                  max={2100}
                  min={1990}
                  onChange={(event) =>
                    patchStructure({ year: event.target.value ? Number(event.target.value) : null })
                  }
                  type="number"
                  value={structure.year ?? ""}
                />
              </Field>
              <Field htmlFor="paper-duration" label="Minutes">
                <Input
                  id="paper-duration"
                  max={360}
                  min={5}
                  onChange={(event) =>
                    patchStructure({ durationMinutes: Number(event.target.value) })
                  }
                  type="number"
                  value={structure.durationMinutes}
                />
              </Field>
            </div>

            {structure.warnings.length > 0 ? (
              <ul className="space-y-1.5 rounded-lg border border-warning/30 bg-warning/[0.06] px-3 py-2.5">
                {structure.warnings.map((warning) => (
                  <li className="flex gap-2 text-2xs leading-5 text-foreground/90" key={warning}>
                    <span aria-hidden="true" className="mt-0.5 text-warning">●</span>
                    {warning}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="rounded-lg border border-success/25 bg-success/[0.05] px-3 py-2 text-2xs text-success">
                The structure looks clean. Check one question against the page before you create it.
              </p>
            )}

            <div className="space-y-5">
              {structure.sections.map((section, sectionIndex) => (
                <section className="rounded-xl border border-border/70" key={section.id}>
                  <div className="flex flex-wrap items-center gap-2 border-b border-border/60 bg-muted/30 px-4 py-2.5">
                    <span className="font-mono text-2xs text-muted-foreground">
                      {String(sectionIndex + 1).padStart(2, "0")}
                    </span>
                    <Input
                      aria-label={`Section ${sectionIndex + 1} title`}
                      className="h-7 max-w-xs text-xs font-medium"
                      onChange={(event) =>
                        setStructure((current) => ({
                          ...current,
                          sections: current.sections.map((row) =>
                            row.id === section.id ? { ...row, title: event.target.value } : row,
                          ),
                        }))
                      }
                      value={section.title}
                    />
                    <span className="ml-auto text-2xs text-muted-foreground">
                      {section.questions.length} question
                      {section.questions.length === 1 ? "" : "s"}
                    </span>
                  </div>

                  <div className="divide-y divide-border/60">
                    {section.questions.map((question, questionIndex) => (
                      <div className="grid gap-3 px-4 py-3" key={question.id}>
                        <div className="flex items-center gap-2">
                          <span className="inline-flex size-6 shrink-0 items-center justify-center rounded-md border border-border/70 font-mono text-2xs tabular-nums text-muted-foreground">
                            {question.number || questionIndex + 1}
                          </span>
                          <span className="text-2xs font-medium">{structure.sections[sectionIndex].title}</span>
                          <div className="ml-auto flex items-center gap-2">
                            <label className="sr-only" htmlFor={`marks-${question.id}`}>
                              Marks
                            </label>
                            <Input
                              className="h-7 w-16 font-mono text-xs tabular-nums"
                              id={`marks-${question.id}`}
                              max={50}
                              min={1}
                              onChange={(event) =>
                                patchQuestion(section.id, question.id, {
                                  marks: Number(event.target.value),
                                })
                              }
                              type="number"
                              value={question.marks}
                            />
                            <label className="sr-only" htmlFor={`type-${question.id}`}>
                              Question type
                            </label>
                            <select
                              className="h-7 rounded-md border border-input bg-transparent px-1.5 text-2xs"
                              id={`type-${question.id}`}
                              onChange={(event) =>
                                patchQuestion(section.id, question.id, {
                                  type: event.target.value as QuestionType,
                                })
                              }
                              value={question.type}
                            >
                              {TYPE_OPTIONS.map((option) => (
                                <option key={option.value} value={option.value}>
                                  {option.label}
                                </option>
                              ))}
                            </select>
                            <Button
                              aria-label="Remove this question"
                              onClick={() => removeQuestion(section.id, question.id)}
                              size="icon-xs"
                              variant="ghost"
                            >
                              <Trash2 aria-hidden="true" />
                            </Button>
                          </div>
                        </div>
                        <Textarea
                          aria-label={`Question ${question.number} prompt`}
                          className="min-h-16 text-sm leading-6"
                          onChange={(event) =>
                            patchQuestion(section.id, question.id, {
                              prompt: event.target.value,
                            })
                          }
                          value={question.prompt}
                        />
                      </div>
                    ))}
                  </div>

                  <div className="border-t border-border/60 px-4 py-2">
                    <Button onClick={() => addQuestion(section.id)} size="xs" variant="ghost">
                      <Plus aria-hidden="true" />
                      Add a question
                    </Button>
                  </div>
                </section>
              ))}
            </div>

            <Button className="justify-start" onClick={addSection} size="sm" variant="outline">
              <Plus aria-hidden="true" />
              Add a section
            </Button>

            {error ? (
              <p className="rounded-lg border border-destructive/30 bg-destructive/[0.06] px-3 py-2 text-xs text-destructive" role="alert">
                {error}
              </p>
            ) : null}
          </div>
        )}

        <DialogFooter className="sticky bottom-0 bg-popover/95">
          {stage === "source" ? (
            <Button loading={Boolean(reading)} onClick={continueFromSource}>
              {reading ? <Loader2 aria-hidden="true" className="animate-spin" /> : <ArrowRight aria-hidden="true" />}
              Check the structure
            </Button>
          ) : (
            <Button loading={Boolean(busy)} onClick={createPaper}>
              {busy ? <Loader2 aria-hidden="true" className="animate-spin" /> : <FileText aria-hidden="true" />}
              {busy ?? "Create paper"}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
