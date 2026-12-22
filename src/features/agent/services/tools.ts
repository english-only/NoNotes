/**
 * Allowlisted agent tool registry (SPEC §14.4, §14.5, §14.9).
 *
 * - Server-side only, typed with zod input schemas.
 * - Exactly the 21 tools in SPEC §14.4; any other name is refused.
 * - High-risk/destructive tools require a one-time confirmation token bound
 *   to user + tool + args hash.
 * - Handlers below are safe in-memory/demo adapters for the local build. The
 *   hosted deployment swaps in database adapters through `context.services`
 *   without widening the allowlist.
 * - Every tool call is audited with an args hash, never raw args.
 * - No arbitrary `fetch_url`: `extract_url` uses the SSRF-safe fetch layer
 *   shared with `/api/extract-url` (or an injected service).
 */

import { randomUUID } from "node:crypto";
import { z } from "zod";

import {
  fetchPublicText,
  PrivateAddressError,
  SafeFetchError,
} from "@/lib/security/safe-fetch";
import {
  appendToolAudit,
  hashArgs,
  type AuditSink,
  type ToolAuditRecord,
  type ToolAuditStatus,
} from "./audit";
import {
  memoryConfirmationStore,
  type ConfirmationTokenStore,
  type ConsumeConfirmationResult,
} from "./confirm";

export const AGENT_LIMITS = Object.freeze({
  maxToolIterations: 8,
  maxOutputTokens: 20_000,
  maxWallClockMs: 60_000,
});

export const TOOL_NAMES = [
  "get_user_profile",
  "search_library",
  "get_due_cards",
  "create_course",
  "enroll_course",
  "create_topic",
  "create_note",
  "append_note",
  "create_cards",
  "start_review",
  "create_questions",
  "start_practice",
  "start_exam",
  "mark_answer",
  "update_plan_block",
  "update_exam_date",
  "import_source",
  "extract_url",
  "explain",
  "quiz",
  "recommend_next_action",
] as const;

export type ToolName = (typeof TOOL_NAMES)[number];
export type ToolRisk = "low" | "medium" | "high";
export type ToolType = "read" | "write" | "action";

export class ToolHandlerError extends Error {
  code: string;
  constructor(code: string, message: string) {
    super(message);
    this.name = "ToolHandlerError";
    this.code = code;
  }
}

export class AgentLimitError extends Error {
  code: "too_many_iterations" | "output_token_budget" | "wall_clock";
  constructor(
    code: AgentLimitError["code"],
    message: string,
  ) {
    super(message);
    this.name = "AgentLimitError";
    this.code = code;
  }
}

export type DemoCourse = {
  id: string;
  code: string;
  title: string;
  createdAt: string;
};

export type NoteBlock = {
  type: "paragraph" | "heading" | "bullet" | "quote" | "formula";
  text: string;
};

export type DemoNote = {
  id: string;
  courseId?: string;
  topicId?: string;
  title: string;
  blocks: NoteBlock[];
  createdAt: string;
  updatedAt: string;
};

export type DemoCard = {
  id: string;
  front: string;
  back: string;
  due: string;
  courseId?: string;
};

export type DemoSource = {
  id: string;
  kind: "text" | "pdf" | "url";
  title: string;
  text?: string;
  url?: string;
  courseId?: string;
  createdAt: string;
};

export type DemoUserState = {
  name: string;
  cohort: string;
  enrolledCourseIds: string[];
  courses: DemoCourse[];
  topics: Array<{ id: string; courseId: string; title: string; createdAt: string }>;
  notes: DemoNote[];
  cards: DemoCard[];
  sources: DemoSource[];
  reviewSessions: Array<Record<string, unknown>>;
  questionSets: Array<{ id: string; questions: Array<Record<string, unknown>>; createdAt: string }>;
  practiceSessions: Array<Record<string, unknown>>;
  examAttempts: Array<Record<string, unknown>>;
  planBlocks: Array<{
    id: string;
    day: string;
    startMinute: number;
    endMinute: number;
    title: string;
    updatedAt: string;
  }>;
  examDates: Array<{
    id: string;
    title: string;
    courseId?: string;
    date: string;
    time?: string;
    updatedAt: string;
  }>;
  answers: Array<Record<string, unknown>>;
  quizzes: Array<Record<string, unknown>>;
};

export class DemoWorkspaceStore {
  private states = new Map<string, DemoUserState>();

  get(userId: string): DemoUserState {
    let state = this.states.get(userId);
    if (!state) {
      state = {
        name: "Demo Student",
        cohort: "HSC 2027",
        enrolledCourseIds: [],
        courses: [],
        topics: [],
        notes: [],
        cards: [],
        sources: [],
        reviewSessions: [],
        questionSets: [],
        practiceSessions: [],
        examAttempts: [],
        planBlocks: [],
        examDates: [],
        answers: [],
        quizzes: [],
      };
      this.states.set(userId, state);
    }
    return state;
  }

  reset(): void {
    this.states.clear();
  }
}

export const demoStore = new DemoWorkspaceStore();

export function __resetDemoStoreForTests(): void {
  demoStore.reset();
}

export type ToolServices = {
  extractUrl?: (
    url: string,
    context: ToolContext,
  ) => Promise<{ url: string; title?: string; contentType?: string; text: string }>;
  markAnswer?: (
    input: z.infer<typeof MarkAnswerSchema>,
    context: ToolContext,
  ) => Promise<unknown>;
};

export type ToolContext = {
  userId: string;
  displayName?: string;
  cohort?: string;
  credits?: number;
  clock?: () => number;
  signal?: AbortSignal;
  timeoutMs?: number;
  store?: DemoWorkspaceStore;
  services?: ToolServices;
  auditSink?: AuditSink;
  confirmationStore?: ConfirmationTokenStore;
};

export type ToolHandlerResult = { data: unknown };

function clockOf(context: ToolContext): number {
  return (context.clock ?? Date.now)();
}

function isoAt(context: ToolContext): string {
  return new Date(clockOf(context)).toISOString();
}

function makeId(prefix: string): string {
  return `${prefix}_${randomUUID()}`;
}

function storeOf(context: ToolContext): DemoWorkspaceStore {
  return context.store ?? demoStore;
}

// ---------------------------------------------------------------------------
// Schemas
// ---------------------------------------------------------------------------

const NoteBlockSchema = z
  .object({
    type: z.enum(["paragraph", "heading", "bullet", "quote", "formula"]),
    text: z.string().trim().min(1).max(5_000),
  })
  .strict();

export const GetUserProfileSchema = z.object({}).strict();

export const SearchLibrarySchema = z
  .object({
    query: z.string().trim().min(1).max(200),
    courseId: z.string().trim().min(1).max(100).optional(),
    limit: z.number().int().min(1).max(50).default(10),
  })
  .strict();

export const GetDueCardsSchema = z
  .object({
    limit: z.number().int().min(1).max(200).default(20),
    courseId: z.string().trim().min(1).max(100).optional(),
  })
  .strict();

export const CreateCourseSchema = z
  .object({
    code: z.string().trim().min(2).max(40),
    title: z.string().trim().min(1).max(160),
  })
  .strict();

export const EnrollCourseSchema = z
  .object({ courseId: z.string().trim().min(1).max(100) })
  .strict();

export const CreateTopicSchema = z
  .object({
    courseId: z.string().trim().min(1).max(100),
    title: z.string().trim().min(1).max(160),
  })
  .strict();

export const CreateNoteSchema = z
  .object({
    courseId: z.string().trim().min(1).max(100).optional(),
    topicId: z.string().trim().min(1).max(100).optional(),
    title: z.string().trim().min(1).max(200),
    blocks: z.array(NoteBlockSchema).min(1).max(100),
  })
  .strict();

export const AppendNoteSchema = z
  .object({
    noteId: z.string().trim().min(1).max(100),
    blocks: z.array(NoteBlockSchema).min(1).max(100),
  })
  .strict();

export const CreateCardsSchema = z
  .object({
    noteId: z.string().trim().min(1).max(100).optional(),
    sourceId: z.string().trim().min(1).max(100).optional(),
    topicId: z.string().trim().min(1).max(100).optional(),
    count: z.number().int().min(1).max(50).default(5),
    cards: z
      .array(
        z
          .object({
            front: z.string().trim().min(1).max(500),
            back: z.string().trim().min(1).max(2_000),
          })
          .strict(),
      )
      .min(1)
      .max(50)
      .optional(),
  })
  .strict()
  .refine(
    (value) =>
      Boolean(value.noteId || value.sourceId || value.topicId || value.cards),
    { message: "Provide a note, source, topic or explicit cards." },
  );

export const StartReviewSchema = z
  .object({
    deckId: z.string().trim().min(1).max(100).optional(),
    courseId: z.string().trim().min(1).max(100).optional(),
    limit: z.number().int().min(1).max(200).default(20),
  })
  .strict();

export const CreateQuestionsSchema = z
  .object({
    topicId: z.string().trim().min(1).max(100).optional(),
    sourceId: z.string().trim().min(1).max(100).optional(),
    count: z.number().int().min(1).max(30).default(5),
    marks: z.number().int().min(1).max(25).optional(),
  })
  .strict()
  .refine((value) => Boolean(value.topicId || value.sourceId), {
    message: "Provide a topic or source.",
  });

export const StartPracticeSchema = z
  .object({
    courseId: z.string().trim().min(1).max(100).optional(),
    topicId: z.string().trim().min(1).max(100).optional(),
    questionIds: z
      .array(z.string().trim().min(1).max(100))
      .min(1)
      .max(50)
      .optional(),
  })
  .strict();

export const StartExamSchema = z
  .object({
    paperId: z.string().trim().min(1).max(100).optional(),
    courseId: z.string().trim().min(1).max(100).optional(),
    title: z.string().trim().min(1).max(200).optional(),
    durationMinutes: z.number().int().min(5).max(240).default(60),
  })
  .strict();

export const MarkAnswerSchema = z
  .object({
    questionId: z.string().trim().min(1).max(100).optional(),
    question: z.string().trim().min(1).max(4_000),
    answer: z.string().trim().min(1).max(12_000),
    criteria: z
      .array(
        z
          .object({
            id: z.string().trim().min(1).max(50),
            text: z.string().trim().min(1).max(500),
            marks: z.number().min(0).max(20),
          })
          .strict(),
      )
      .max(20)
      .optional(),
  })
  .strict();

export const UpdatePlanBlockSchema = z
  .object({
    blockId: z.string().trim().min(1).max(100),
    day: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    startMinute: z.number().int().min(0).max(1439).optional(),
    endMinute: z.number().int().min(1).max(1440).optional(),
    title: z.string().trim().min(1).max(160).optional(),
  })
  .strict()
  .refine(
    (value) =>
      value.startMinute === undefined ||
      value.endMinute === undefined ||
      value.endMinute > value.startMinute,
    { message: "End minute must be after start minute." },
  );

export const UpdateExamDateSchema = z
  .object({
    examId: z.string().trim().min(1).max(100).optional(),
    courseId: z.string().trim().min(1).max(100).optional(),
    title: z.string().trim().min(1).max(160).optional(),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    time: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  })
  .strict();

export const ImportSourceSchema = z
  .object({
    kind: z.enum(["text", "pdf", "url"]),
    title: z.string().trim().min(1).max(200),
    text: z.string().max(200_000).optional(),
    url: z.string().trim().url().max(2_048).optional(),
    courseId: z.string().trim().min(1).max(100).optional(),
  })
  .strict()
  .refine(
    (value) => {
      if (value.kind === "url") return Boolean(value.url);
      return Boolean(value.text && value.text.trim().length > 0);
    },
    { message: "Text/PDF sources need text; URL sources need a URL." },
  );

export const ExtractUrlSchema = z
  .object({ url: z.string().trim().min(1).max(2_048) })
  .strict();

export const ExplainSchema = z
  .object({
    query: z.string().trim().min(1).max(4_000),
    sourceId: z.string().trim().min(1).max(100).optional(),
    topicId: z.string().trim().min(1).max(100).optional(),
  })
  .strict();

export const QuizSchema = z
  .object({
    topicId: z.string().trim().min(1).max(100).optional(),
    courseId: z.string().trim().min(1).max(100).optional(),
    questionCount: z.number().int().min(1).max(20).default(5),
  })
  .strict();

export const RecommendNextActionSchema = z.object({}).strict();

// ---------------------------------------------------------------------------
// Handlers (safe in-memory/demo adapters)
// ---------------------------------------------------------------------------

function stripHtmlToText(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

async function defaultExtractUrl(
  rawUrl: string,
  context: ToolContext,
): Promise<{ url: string; title?: string; contentType?: string; text: string }> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new ToolHandlerError("invalid_url", "That URL is not valid.");
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new ToolHandlerError(
      "invalid_url",
      "Only HTTP and HTTPS URLs are supported.",
    );
  }
  if (context.signal?.aborted) {
    throw new ToolHandlerError("aborted", "Tool call was cancelled.");
  }
  try {
    const fetched = await fetchPublicText(parsed.toString());
    const isHtml = fetched.contentType.includes("html");
    const text = isHtml ? stripHtmlToText(fetched.text) : fetched.text;
    return {
      url: fetched.url,
      title: parsed.hostname,
      contentType: fetched.contentType,
      text: text.slice(0, 20_000),
    };
  } catch (error) {
    if (error instanceof PrivateAddressError) {
      throw new ToolHandlerError(
        "ssrf_blocked",
        "Cannot fetch private or internal URLs.",
      );
    }
    if (error instanceof SafeFetchError) {
      throw new ToolHandlerError(
        "extraction_failed",
        error.code === "timeout"
          ? "The page timed out."
          : "Could not extract readable text from that URL.",
      );
    }
    throw new ToolHandlerError(
      "extraction_failed",
      "Could not extract readable text from that URL.",
    );
  }
}

function findCourse(state: DemoUserState, courseId: string) {
  return state.courses.find((course) => course.id === courseId);
}

function requireCourse(state: DemoUserState, courseId: string) {
  const course = findCourse(state, courseId);
  if (!course) {
    throw new ToolHandlerError("not_found", "Course not found.");
  }
  return course;
}

// ---------------------------------------------------------------------------
// Registry
// ---------------------------------------------------------------------------

type RegisteredTool = {
  name: ToolName;
  type: ToolType;
  risk: ToolRisk;
  destructive: boolean;
  requiresConfirmation: boolean;
  description: string;
  inputSchema: z.ZodType;
  handler: (input: unknown, context: ToolContext) => Promise<ToolHandlerResult>;
};

function defineTool<S extends z.ZodType>(config: {
  name: ToolName;
  type: ToolType;
  risk: ToolRisk;
  destructive?: boolean;
  description: string;
  inputSchema: S;
  handler: (input: z.infer<S>, context: ToolContext) => Promise<ToolHandlerResult>;
}): RegisteredTool {
  return {
    name: config.name,
    type: config.type,
    risk: config.risk,
    destructive: config.destructive ?? false,
    requiresConfirmation: config.risk === "high" || Boolean(config.destructive),
    description: config.description,
    inputSchema: config.inputSchema,
    handler: config.handler as (input: unknown, context: ToolContext) => Promise<ToolHandlerResult>,
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export const TOOL_DEFINITIONS: Readonly<Record<ToolName, RegisteredTool>> = {
  get_user_profile: defineTool({
    name: "get_user_profile",
    type: "read",
    risk: "low",
    description: "Read the student's name, cohort, courses, exams and credits.",
    inputSchema: GetUserProfileSchema,
    handler: async (_input, context) => {
      const state = storeOf(context).get(context.userId);
      return {
        data: {
          userId: context.userId,
          name: context.displayName ?? state.name,
          cohort: context.cohort ?? state.cohort,
          courses: state.courses.filter((course) =>
            state.enrolledCourseIds.includes(course.id),
          ),
          topics: state.topics,
          exams: state.examDates,
          credits: context.credits ?? 0,
        },
      };
    },
  }),

  search_library: defineTool({
    name: "search_library",
    type: "read",
    risk: "low",
    description: "Search notes, sources and chunks in the student's library.",
    inputSchema: SearchLibrarySchema,
    handler: async (input, context) => {
      const state = storeOf(context).get(context.userId);
      const needle = input.query.toLowerCase();
      const results: Array<Record<string, unknown>> = [];
      for (const note of state.notes) {
        if (input.courseId && note.courseId !== input.courseId) continue;
        const haystack = `${note.title} ${note.blocks.map((b) => b.text).join(" ")}`.toLowerCase();
        if (haystack.includes(needle)) {
          results.push({
            type: "note",
            id: note.id,
            title: note.title,
            excerpt: note.blocks.map((b) => b.text).join(" ").slice(0, 200),
          });
        }
      }
      for (const source of state.sources) {
        if (input.courseId && source.courseId !== input.courseId) continue;
        const haystack = `${source.title} ${source.text ?? ""}`.toLowerCase();
        if (haystack.includes(needle)) {
          results.push({
            type: "source",
            id: source.id,
            title: source.title,
            excerpt: (source.text ?? "").slice(0, 200),
          });
        }
      }
      return { data: { query: input.query, results: results.slice(0, input.limit) } };
    },
  }),

  get_due_cards: defineTool({
    name: "get_due_cards",
    type: "read",
    risk: "low",
    description: "List cards due for review.",
    inputSchema: GetDueCardsSchema,
    handler: async (input, context) => {
      const state = storeOf(context).get(context.userId);
      const now = clockOf(context);
      const due = state.cards
        .filter(
          (card) =>
            Date.parse(card.due) <= now &&
            (!input.courseId || card.courseId === input.courseId),
        )
        .sort((a, b) => Date.parse(a.due) - Date.parse(b.due))
        .slice(0, input.limit);
      return { data: { cards: due, count: due.length } };
    },
  }),

  create_course: defineTool({
    name: "create_course",
    type: "write",
    risk: "medium",
    description: "Add a course from the catalogue.",
    inputSchema: CreateCourseSchema,
    handler: async (input, context) => {
      const state = storeOf(context).get(context.userId);
      const existing = state.courses.find(
        (course) => course.code.toLowerCase() === input.code.toLowerCase(),
      );
      if (existing) {
        return { data: { course: existing, created: false } };
      }
      const course: DemoCourse = {
        id: makeId("course"),
        code: input.code,
        title: input.title,
        createdAt: isoAt(context),
      };
      state.courses.push(course);
      return { data: { course, created: true } };
    },
  }),

  enroll_course: defineTool({
    name: "enroll_course",
    type: "write",
    risk: "medium",
    description: "Enrol the student in a course.",
    inputSchema: EnrollCourseSchema,
    handler: async (input, context) => {
      const state = storeOf(context).get(context.userId);
      const course = requireCourse(state, input.courseId);
      if (!state.enrolledCourseIds.includes(course.id)) {
        state.enrolledCourseIds.push(course.id);
      }
      return { data: { enrolled: true, course } };
    },
  }),

  create_topic: defineTool({
    name: "create_topic",
    type: "write",
    risk: "medium",
    description: "Add a topic under a course.",
    inputSchema: CreateTopicSchema,
    handler: async (input, context) => {
      const state = storeOf(context).get(context.userId);
      const course = requireCourse(state, input.courseId);
      const topic = {
        id: makeId("topic"),
        courseId: course.id,
        title: input.title,
        createdAt: isoAt(context),
      };
      state.topics.push(topic);
      return { data: { topic } };
    },
  }),

  create_note: defineTool({
    name: "create_note",
    type: "write",
    risk: "medium",
    description: "Create a note with blocks.",
    inputSchema: CreateNoteSchema,
    handler: async (input, context) => {
      const state = storeOf(context).get(context.userId);
      const timestamp = isoAt(context);
      const note: DemoNote = {
        id: makeId("note"),
        ...(input.courseId ? { courseId: input.courseId } : {}),
        ...(input.topicId ? { topicId: input.topicId } : {}),
        title: input.title,
        blocks: input.blocks,
        createdAt: timestamp,
        updatedAt: timestamp,
      };
      state.notes.push(note);
      return { data: { note } };
    },
  }),

  append_note: defineTool({
    name: "append_note",
    type: "write",
    risk: "medium",
    description: "Append blocks to an existing note.",
    inputSchema: AppendNoteSchema,
    handler: async (input, context) => {
      const state = storeOf(context).get(context.userId);
      const note = state.notes.find((item) => item.id === input.noteId);
      if (!note) {
        throw new ToolHandlerError("not_found", "Note not found.");
      }
      if (note.blocks.length + input.blocks.length > 500) {
        throw new ToolHandlerError(
          "limit_reached",
          "This note is too long to append more blocks.",
        );
      }
      note.blocks.push(...input.blocks);
      note.updatedAt = isoAt(context);
      return { data: { note } };
    },
  }),

  create_cards: defineTool({
    name: "create_cards",
    type: "write",
    risk: "medium",
    description: "Generate cards from a note, source or topic.",
    inputSchema: CreateCardsSchema,
    handler: async (input, context) => {
      const state = storeOf(context).get(context.userId);
      let seedCards = input.cards;
      if (!seedCards) {
        if (input.noteId) {
          const note = state.notes.find((item) => item.id === input.noteId);
          if (!note) throw new ToolHandlerError("not_found", "Note not found.");
          seedCards = Array.from({ length: input.count }, (_, index) => {
            const block = note.blocks[index % note.blocks.length];
            return {
              front: `${note.title}: ${block.text.slice(0, 160)}`,
              back: block.text,
            };
          });
        } else if (input.sourceId) {
          const source = state.sources.find((item) => item.id === input.sourceId);
          if (!source) throw new ToolHandlerError("not_found", "Source not found.");
          const text = source.text ?? source.title;
          seedCards = Array.from({ length: input.count }, (_, index) => ({
            front: `${source.title} — point ${index + 1}`,
            back: text.slice(index * 160, (index + 1) * 160) || source.title,
          }));
        } else if (input.topicId) {
          const topic = state.topics.find((item) => item.id === input.topicId);
          if (!topic) throw new ToolHandlerError("not_found", "Topic not found.");
          seedCards = Array.from({ length: input.count }, (_, index) => ({
            front: `${topic.title} — key idea ${index + 1}`,
            back: `Add the answer from your notes for ${topic.title}.`,
          }));
        } else {
          throw new ToolHandlerError(
            "invalid_request",
            "Provide a note, source, topic or explicit cards.",
          );
        }
      }
      const nowIso = isoAt(context);
      const cards: DemoCard[] = seedCards.slice(0, 50).map((card) => ({
        id: makeId("card"),
        front: card.front,
        back: card.back,
        due: nowIso,
        ...(input.noteId
          ? { courseId: state.notes.find((n) => n.id === input.noteId)?.courseId }
          : {}),
      }));
      state.cards.push(...cards);
      return { data: { cards, created: cards.length } };
    },
  }),

  start_review: defineTool({
    name: "start_review",
    type: "action",
    risk: "medium",
    description: "Start a review flow.",
    inputSchema: StartReviewSchema,
    handler: async (input, context) => {
      const state = storeOf(context).get(context.userId);
      const now = clockOf(context);
      const due = state.cards.filter((card) => Date.parse(card.due) <= now);
      const session = {
        id: makeId("review"),
        deckId: input.deckId,
        courseId: input.courseId,
        limit: input.limit,
        available: due.length,
        startedAt: isoAt(context),
        status: "active",
      };
      state.reviewSessions.push(session);
      return { data: { session } };
    },
  }),

  create_questions: defineTool({
    name: "create_questions",
    type: "write",
    risk: "medium",
    description: "Generate practice questions for a topic or source.",
    inputSchema: CreateQuestionsSchema,
    handler: async (input, context) => {
      const state = storeOf(context).get(context.userId);
      let subject = "this topic";
      if (input.topicId) {
        const topic = state.topics.find((item) => item.id === input.topicId);
        if (!topic) throw new ToolHandlerError("not_found", "Topic not found.");
        subject = topic.title;
      } else if (input.sourceId) {
        const source = state.sources.find((item) => item.id === input.sourceId);
        if (!source) throw new ToolHandlerError("not_found", "Source not found.");
        subject = source.title;
      }
      const marks = input.marks ?? 3;
      const questions = Array.from({ length: input.count }, (_, index) => ({
        id: makeId("question"),
        number: index + 1,
        prompt: `Question ${index + 1} on ${subject}`,
        marks,
        status: "draft",
      }));
      const questionSet = {
        id: makeId("question_set"),
        questions,
        createdAt: isoAt(context),
      };
      state.questionSets.push(questionSet);
      return { data: { questionSetId: questionSet.id, questions } };
    },
  }),

  start_practice: defineTool({
    name: "start_practice",
    type: "action",
    risk: "medium",
    description: "Start a practice session.",
    inputSchema: StartPracticeSchema,
    handler: async (input, context) => {
      const state = storeOf(context).get(context.userId);
      const session = {
        id: makeId("practice"),
        courseId: input.courseId,
        topicId: input.topicId,
        questionIds: input.questionIds ?? [],
        startedAt: isoAt(context),
        status: "active",
      };
      state.practiceSessions.push(session);
      return { data: { session } };
    },
  }),

  start_exam: defineTool({
    name: "start_exam",
    type: "action",
    risk: "high",
    description: "Start a timed exam attempt.",
    inputSchema: StartExamSchema,
    handler: async (input, context) => {
      const state = storeOf(context).get(context.userId);
      const now = clockOf(context);
      const attempt = {
        id: makeId("exam_attempt"),
        paperId: input.paperId,
        courseId: input.courseId,
        title: input.title ?? "Timed exam",
        durationMinutes: input.durationMinutes,
        startedAt: new Date(now).toISOString(),
        expiresAt: new Date(now + input.durationMinutes * 60_000).toISOString(),
        status: "in_progress",
      };
      state.examAttempts.push(attempt);
      return { data: { attempt } };
    },
  }),

  mark_answer: defineTool({
    name: "mark_answer",
    type: "write",
    risk: "medium",
    description: "Mark an answer using a rubric.",
    inputSchema: MarkAnswerSchema,
    handler: async (input, context) => {
      const state = storeOf(context).get(context.userId);
      const answerRecord: Record<string, unknown> = {
        id: makeId("answer"),
        questionId: input.questionId,
        question: input.question,
        answer: input.answer,
        criteria: input.criteria ?? [],
        createdAt: isoAt(context),
      };
      state.answers.push(answerRecord);
      if (context.services?.markAnswer) {
        const marked = await context.services.markAnswer(input, context);
        return { data: { answerId: answerRecord.id, marked } };
      }
      return {
        data: {
          answerId: answerRecord.id,
          status: "pending_marking",
          isEstimate: true,
          needsGateway: true,
          message:
            "Answer saved. Connect the hosted AI gateway to mark it against the rubric.",
        },
      };
    },
  }),

  update_plan_block: defineTool({
    name: "update_plan_block",
    type: "write",
    risk: "high",
    destructive: true,
    description: "Move or create a plan block.",
    inputSchema: UpdatePlanBlockSchema,
    handler: async (input, context) => {
      const state = storeOf(context).get(context.userId);
      const updatedAt = isoAt(context);
      const existing = state.planBlocks.find((block) => block.id === input.blockId);
      if (existing) {
        existing.day = input.day;
        if (input.startMinute !== undefined) existing.startMinute = input.startMinute;
        if (input.endMinute !== undefined) existing.endMinute = input.endMinute;
        if (input.title !== undefined) existing.title = input.title;
        existing.updatedAt = updatedAt;
        return { data: { block: existing, created: false } };
      }
      if (
        input.startMinute === undefined ||
        input.endMinute === undefined ||
        input.title === undefined
      ) {
        throw new ToolHandlerError(
          "invalid_request",
          "New plan blocks need a day, start, end and title.",
        );
      }
      const block = {
        id: input.blockId,
        day: input.day,
        startMinute: input.startMinute,
        endMinute: input.endMinute,
        title: input.title,
        updatedAt,
      };
      state.planBlocks.push(block);
      return { data: { block, created: true } };
    },
  }),

  update_exam_date: defineTool({
    name: "update_exam_date",
    type: "write",
    risk: "medium",
    description: "Add or edit an exam date.",
    inputSchema: UpdateExamDateSchema,
    handler: async (input, context) => {
      const state = storeOf(context).get(context.userId);
      const updatedAt = isoAt(context);
      const existing = input.examId
        ? state.examDates.find((exam) => exam.id === input.examId)
        : undefined;
      if (existing) {
        existing.date = input.date;
        if (input.time !== undefined) existing.time = input.time;
        if (input.title !== undefined) existing.title = input.title;
        if (input.courseId !== undefined) existing.courseId = input.courseId;
        existing.updatedAt = updatedAt;
        return { data: { exam: existing, created: false } };
      }
      const exam = {
        id: input.examId ?? makeId("exam_date"),
        title: input.title ?? "Exam",
        ...(input.courseId ? { courseId: input.courseId } : {}),
        date: input.date,
        ...(input.time ? { time: input.time } : {}),
        updatedAt,
      };
      state.examDates.push(exam);
      return { data: { exam, created: true } };
    },
  }),

  import_source: defineTool({
    name: "import_source",
    type: "write",
    risk: "medium",
    description: "Import a text, PDF or URL source.",
    inputSchema: ImportSourceSchema,
    handler: async (input, context) => {
      const state = storeOf(context).get(context.userId);
      let text = input.text;
      if (input.kind === "url") {
        if (!text) {
          const extractor = context.services?.extractUrl ?? defaultExtractUrl;
          const extracted = await extractor(input.url as string, context);
          text = extracted.text;
        }
      }
      if (!text || text.trim().length === 0) {
        throw new ToolHandlerError(
          "empty_source",
          "That source contains no readable text.",
        );
      }
      const source: DemoSource = {
        id: makeId("source"),
        kind: input.kind,
        title: input.title,
        text,
        ...(input.url ? { url: input.url } : {}),
        ...(input.courseId ? { courseId: input.courseId } : {}),
        createdAt: isoAt(context),
      };
      state.sources.push(source);
      return { data: { source } };
    },
  }),

  extract_url: defineTool({
    name: "extract_url",
    type: "read",
    risk: "medium",
    description: "Extract readable text via the SSRF-safe route.",
    inputSchema: ExtractUrlSchema,
    handler: async (input, context) => {
      const extractor = context.services?.extractUrl ?? defaultExtractUrl;
      const result = await extractor(input.url, context);
      return { data: result };
    },
  }),

  explain: defineTool({
    name: "explain",
    type: "read",
    risk: "low",
    description: "Explain a topic, source or question.",
    inputSchema: ExplainSchema,
    handler: async (input, context) => {
      const state = storeOf(context).get(context.userId);
      const needle = input.query.toLowerCase();
      const matches = [
        ...state.notes
          .filter(
            (note) =>
              note.id === input.topicId ||
              `${note.title} ${note.blocks.map((b) => b.text).join(" ")}`
                .toLowerCase()
                .includes(needle),
          )
          .slice(0, 3)
          .map((note) => ({
            type: "note",
            id: note.id,
            title: note.title,
            excerpt: note.blocks.map((b) => b.text).join(" ").slice(0, 240),
          })),
        ...state.sources
          .filter(
            (source) =>
              source.id === input.sourceId ||
              `${source.title} ${source.text ?? ""}`.toLowerCase().includes(needle),
          )
          .slice(0, 3)
          .map((source) => ({
            type: "source",
            id: source.id,
            title: source.title,
            excerpt: (source.text ?? "").slice(0, 240),
          })),
      ];
      return {
        data: {
          query: input.query,
          matches,
          nonAiFallback: true,
          message:
            "Use the hosted tutor gateway for a crafted explanation; these are matching workspace excerpts.",
        },
      };
    },
  }),

  quiz: defineTool({
    name: "quiz",
    type: "action",
    risk: "medium",
    description: "Run a short quiz.",
    inputSchema: QuizSchema,
    handler: async (input, context) => {
      const state = storeOf(context).get(context.userId);
      const session = {
        id: makeId("quiz"),
        topicId: input.topicId,
        courseId: input.courseId,
        questionCount: input.questionCount,
        startedAt: isoAt(context),
        status: "active",
      };
      state.quizzes.push(session);
      return { data: { session } };
    },
  }),

  recommend_next_action: defineTool({
    name: "recommend_next_action",
    type: "read",
    risk: "low",
    description: "Recommend the next cross-feature action.",
    inputSchema: RecommendNextActionSchema,
    handler: async (_input, context) => {
      const state = storeOf(context).get(context.userId);
      const now = clockOf(context);
      const due = state.cards.filter((card) => Date.parse(card.due) <= now).length;
      if (due > 0) {
        return {
          data: {
            action: "start_review",
            reason: `${due} card${due === 1 ? " is" : "s are"} due for review.`,
          },
        };
      }
      const upcomingExam = state.examDates
        .filter((exam) => Date.parse(`${exam.date}T00:00:00Z`) >= now)
        .sort((a, b) => a.date.localeCompare(b.date))[0];
      if (upcomingExam) {
        return {
          data: {
            action: "update_plan_block",
            reason: `Plan study time before ${upcomingExam.title} on ${upcomingExam.date}.`,
          },
        };
      }
      if (state.notes.length > 0) {
        return {
          data: {
            action: "create_cards",
            reason: "Turn your latest note into review cards.",
          },
        };
      }
      if (state.courses.length === 0) {
        return {
          data: {
            action: "get_user_profile",
            reason: "Add your first course to personalise the workspace.",
          },
        };
      }
      return {
        data: {
          action: "explain",
          reason: "Ask a tutor question about your current course.",
        },
      };
    },
  }),
};

// ---------------------------------------------------------------------------
// Registry helpers and execution
// ---------------------------------------------------------------------------

export function isAllowedTool(name: string): name is ToolName {
  return (TOOL_NAMES as readonly string[]).includes(name);
}

export function getToolDefinition(name: string): RegisteredTool | undefined {
  return isAllowedTool(name) ? TOOL_DEFINITIONS[name] : undefined;
}

export function listTools(): Array<{
  name: ToolName;
  type: ToolType;
  risk: ToolRisk;
  destructive: boolean;
  requiresConfirmation: boolean;
  description: string;
}> {
  return TOOL_NAMES.map((name) => {
    const tool = TOOL_DEFINITIONS[name];
    return {
      name: tool.name,
      type: tool.type,
      risk: tool.risk,
      destructive: tool.destructive,
      requiresConfirmation: tool.requiresConfirmation,
      description: tool.description,
    };
  });
}

export type ToolValidationResult =
  | { ok: true; data: unknown }
  | { ok: false; issues: Array<{ path: string; message: string }> };

export function validateToolInput(name: string, args: unknown): ToolValidationResult {
  const tool = getToolDefinition(name);
  if (!tool) {
    return {
      ok: false,
      issues: [{ path: "", message: "Tool is not allowlisted." }],
    };
  }
  const parsed = tool.inputSchema.safeParse(args);
  if (!parsed.success) {
    return {
      ok: false,
      issues: parsed.error.issues.map((issue) => ({
        path: issue.path.join("."),
        message: issue.message,
      })),
    };
  }
  return { ok: true, data: parsed.data };
}

export type ToolExecutionErrorCode =
  | "unknown_tool"
  | "invalid_args"
  | "confirmation_required"
  | "invalid_confirmation"
  | "handler_error"
  | "timeout"
  | "aborted"
  | "audit_failed";

export type ToolExecutionResult =
  | { ok: true; tool: ToolName; data: unknown }
  | {
      ok: false;
      tool: string;
      error: {
        code: ToolExecutionErrorCode;
        message: string;
        issues?: Array<{ path: string; message: string }>;
        requiresConfirmation?: boolean;
        reason?: string;
      };
    };

export type ExecuteToolCallInput = {
  name: string;
  args: unknown;
  context: ToolContext;
  confirmationToken?: string;
};

export function createAgentBudget(options: {
  clock?: () => number;
  maxIterations?: number;
  maxOutputTokens?: number;
  maxWallClockMs?: number;
} = {}) {
  const clock = options.clock ?? Date.now;
  const maxIterations = Math.min(
    options.maxIterations ?? AGENT_LIMITS.maxToolIterations,
    AGENT_LIMITS.maxToolIterations,
  );
  const maxOutputTokens = Math.min(
    options.maxOutputTokens ?? AGENT_LIMITS.maxOutputTokens,
    AGENT_LIMITS.maxOutputTokens,
  );
  const maxWallClockMs = Math.min(
    options.maxWallClockMs ?? AGENT_LIMITS.maxWallClockMs,
    AGENT_LIMITS.maxWallClockMs,
  );
  const startedAt = clock();
  let iterations = 0;
  let outputTokens = 0;

  const assertWallClock = () => {
    if (clock() - startedAt > maxWallClockMs) {
      throw new AgentLimitError(
        "wall_clock",
        "Agent request exceeded the 60 second limit.",
      );
    }
  };

  return {
    get iterations() {
      return iterations;
    },
    get outputTokens() {
      return outputTokens;
    },
    get elapsedMs() {
      return clock() - startedAt;
    },
    beginIteration(): void {
      assertWallClock();
      if (iterations >= maxIterations) {
        throw new AgentLimitError(
          "too_many_iterations",
          "Agent request exceeded 8 tool iterations.",
        );
      }
      iterations += 1;
    },
    addOutputTokens(tokens: number): void {
      assertWallClock();
      if (!Number.isFinite(tokens) || tokens < 0) return;
      outputTokens += Math.floor(tokens);
      if (outputTokens > maxOutputTokens) {
        throw new AgentLimitError(
          "output_token_budget",
          "Agent request exceeded the 20,000 output token budget.",
        );
      }
    },
    assertWithinBudget: assertWallClock,
  };
}

async function runHandlerWithLimits(
  handler: () => Promise<ToolHandlerResult>,
  options: {
    timeoutMs: number;
    signal?: AbortSignal;
    clock: () => number;
  },
): Promise<ToolHandlerResult> {
  const timeoutMs = Math.min(
    Math.max(1, options.timeoutMs),
    AGENT_LIMITS.maxWallClockMs,
  );
  if (options.signal?.aborted) {
    throw new ToolHandlerError("aborted", "Tool call was cancelled.");
  }
  return await new Promise<ToolHandlerResult>((resolve, reject) => {
    let settled = false;
    const finish = (fn: () => void) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      options.signal?.removeEventListener("abort", onAbort);
      fn();
    };
    const onAbort = () => {
      finish(() =>
        reject(new ToolHandlerError("aborted", "Tool call was cancelled.")),
      );
    };
    const timer = setTimeout(() => {
      finish(() =>
        reject(new ToolHandlerError("timeout", "Tool call timed out.")),
      );
    }, timeoutMs);
    if (typeof timer === "object" && timer !== null && "unref" in timer) {
      (timer as { unref?: () => void }).unref?.();
    }
    options.signal?.addEventListener("abort", onAbort, { once: true });
    handler().then(
      (value) => finish(() => resolve(value)),
      (error) =>
        finish(() =>
          reject(
            error instanceof ToolHandlerError
              ? error
              : new ToolHandlerError(
                  "handler_error",
                  "The tool could not complete that action.",
                ),
          ),
        ),
    );
  });
}

export async function executeToolCall(
  input: ExecuteToolCallInput,
): Promise<ToolExecutionResult> {
  const clock = input.context.clock ?? Date.now;
  const startedAt = clock();

  // Audit failures fail closed: before side effects we refuse the call with
  // `audit_failed`; after a handler ran, the side effect may have happened but
  // the caller still gets an explicit failure (routes map this to 500).
  const auditFailure = (tool: string): ToolExecutionResult => ({
    ok: false,
    tool,
    error: {
      code: "audit_failed",
      message: "The action could not be recorded.",
    },
  });

  const audit = async (
    status: ToolAuditStatus,
    options: {
      risk?: ToolAuditRecord["risk"];
      errorCode?: string;
      resultSummary?: string;
    } = {},
  ): Promise<boolean> => {
    try {
      await appendToolAudit(
        {
          userId: input.context.userId,
          tool: input.name,
          args: input.args,
          risk: options.risk ?? "unknown",
          status,
          startedAt,
          finishedAt: clock(),
          errorCode: options.errorCode,
          resultSummary: options.resultSummary,
        },
        input.context.auditSink,
      );
      return true;
    } catch {
      return false;
    }
  };

  const tool = getToolDefinition(input.name);
  if (!tool) {
    if (!(await audit("denied", { errorCode: "unknown_tool", resultSummary: "denied" }))) {
      return auditFailure(input.name);
    }
    return {
      ok: false,
      tool: input.name,
      error: { code: "unknown_tool", message: "That tool is not available." },
    };
  }

  const validation = validateToolInput(input.name, input.args);
  if (!validation.ok) {
    if (
      !(await audit("invalid_args", {
        risk: tool.risk,
        errorCode: "invalid_args",
        resultSummary: "invalid_args",
      }))
    ) {
      return auditFailure(tool.name);
    }
    return {
      ok: false,
      tool: tool.name,
      error: {
        code: "invalid_args",
        message: "The tool arguments were not valid.",
        issues: validation.issues,
      },
    };
  }

  if (tool.requiresConfirmation) {
    if (!input.confirmationToken) {
      if (
        !(await audit("confirmation_required", {
          risk: tool.risk,
          errorCode: "confirmation_required",
          resultSummary: "confirmation_required",
        }))
      ) {
        return auditFailure(tool.name);
      }
      return {
        ok: false,
        tool: tool.name,
        error: {
          code: "confirmation_required",
          message: "This action needs confirmation before it can run.",
          requiresConfirmation: true,
        },
      };
    }
    const confirmationStore =
      input.context.confirmationStore ?? memoryConfirmationStore;
    let consumed: ConsumeConfirmationResult;
    try {
      consumed = await confirmationStore.consume({
        token: input.confirmationToken,
        userId: input.context.userId,
        tool: tool.name,
        args: validation.data,
        now: clock(),
      });
    } catch {
      consumed = { ok: false, reason: "invalid" };
    }
    if (!consumed.ok) {
      if (
        !(await audit("denied", {
          risk: tool.risk,
          errorCode: `confirmation_${consumed.reason}`,
          resultSummary: "denied",
        }))
      ) {
        return auditFailure(tool.name);
      }
      return {
        ok: false,
        tool: tool.name,
        error: {
          code: "invalid_confirmation",
          message: "The confirmation token is not valid for this action.",
          reason: consumed.reason,
        },
      };
    }
  }

  try {
    const result = await runHandlerWithLimits(
      () => tool.handler(validation.data, input.context),
      {
        timeoutMs: input.context.timeoutMs ?? AGENT_LIMITS.maxWallClockMs,
        signal: input.context.signal,
        clock,
      },
    );
    if (
      !(await audit("executed", {
        risk: tool.risk,
        resultSummary: "ok",
      }))
    ) {
      return auditFailure(tool.name);
    }
    return { ok: true, tool: tool.name, data: result.data };
  } catch (error) {
    const handlerError =
      error instanceof ToolHandlerError
        ? error
        : // Defensive error from runHandlerWithLimits for non-handler throws.
          new ToolHandlerError(
            "handler_error",
            "The tool could not complete that action.",
          );
    const status: ToolAuditStatus =
      handlerError.code === "timeout"
        ? "timeout"
        : handlerError.code === "aborted"
          ? "aborted"
          : "handler_error";
    if (
      !(await audit(status, {
        risk: tool.risk,
        errorCode: handlerError.code,
        resultSummary: status,
      }))
    ) {
      return auditFailure(tool.name);
    }
    if (handlerError.code === "timeout") {
      return {
        ok: false,
        tool: tool.name,
        error: { code: "timeout", message: "The action timed out. Try again." },
      };
    }
    if (handlerError.code === "aborted") {
      return {
        ok: false,
        tool: tool.name,
        error: { code: "aborted", message: "The action was cancelled." },
      };
    }
    return {
      ok: false,
      tool: tool.name,
      error: {
        code: "handler_error",
        message: handlerError.message,
      },
    };
  }
}

export { hashArgs, isRecord };
