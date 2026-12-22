"use client";

import { listExams, type ExamRecord } from "@/lib/domain/exams";
import {
  getExamAttempt,
  getPaper,
  listAnswers,
  listCourses,
  listExamAttempts,
  listPapers,
  listQuestions,
} from "@/lib/database/manan/repositories";
import type {
  Answer,
  Course,
  ExamAttempt,
  Paper,
  Question,
} from "@/lib/database/manan/schema";
import { previousAttempt } from "./exam-results";
import { loadPaperStructure, type PaperStructure } from "@/features/exams/services/store";

export type ExamsHubData = {
  courses: Course[];
  papers: Paper[];
  questions: Question[];
  attempts: ExamAttempt[];
  exams: ExamRecord[];
  structures: Record<string, PaperStructure | null>;
};

export async function loadExamsHub(): Promise<ExamsHubData> {
  const [courses, papers, questions, attempts, exams] = await Promise.all([
    listCourses(),
    listPapers(),
    listQuestions(),
    listExamAttempts(),
    listExams(),
  ]);
  const structures: Record<string, PaperStructure | null> = {};
  await Promise.all(
    papers.map(async (paper) => {
      structures[paper.id] = await loadPaperStructure(paper.id);
    }),
  );
  return { courses, papers, questions, attempts, exams, structures };
}

export type AttemptBundle = {
  attempt: ExamAttempt | null;
  paper: Paper | null;
  course: Course | null;
  questions: Question[];
  answers: Answer[];
  structure: PaperStructure | null;
  attempts: ExamAttempt[];
  previous: ExamAttempt | null;
  previousAnswers: Answer[];
};

export async function loadAttemptBundle(attemptId: string): Promise<AttemptBundle> {
  const attempt = await getExamAttempt(attemptId);
  if (!attempt) {
    return {
      attempt: null,
      paper: null,
      course: null,
      questions: [],
      answers: [],
      structure: null,
      attempts: [],
      previous: null,
      previousAnswers: [],
    };
  }

  const [paper, courseRows, questionRows, answers, attempts] = await Promise.all([
    getPaper(attempt.paperId),
    listCourses(),
    listQuestions({ paperId: attempt.paperId }),
    listAnswers({ attemptId }),
    listExamAttempts({ paperId: attempt.paperId }),
  ]);
  // The schema has no question order column; creation order is the paper order.
  const questions = [...questionRows].sort((a, b) => a.createdAt - b.createdAt);
  const structure = paper ? await loadPaperStructure(paper.id) : null;
  const previous = previousAttempt(attempts, attempt);
  const previousAnswers = previous
    ? await listAnswers({ attemptId: previous.id })
    : [];

  return {
    attempt,
    paper,
    course: courseRows.find((row) => row.id === attempt.courseId) ?? null,
    questions,
    answers,
    structure,
    attempts,
    previous,
    previousAnswers,
  };
}

export function paperTotals(questions: Question[]): { count: number; marks: number } {
  return {
    count: questions.length,
    marks: questions.reduce((sum, question) => sum + question.marks, 0),
  };
}

export function formatPaperDate(timestamp: number): string {
  return new Intl.DateTimeFormat("en-AU", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(timestamp));
}

export function formatPaperDateTime(timestamp: number): string {
  return new Intl.DateTimeFormat("en-AU", {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(timestamp));
}
