"use client";

import {
  chat,
  describeAiError,
  getAiConfig,
  type ChatRequest,
} from "@/lib/ai/manan-ai";
import { saveAiRawResponse } from "@/lib/database/manan/repositories";
import type { Chunk, Source } from "@/lib/database/manan/schema";
import {
  GENERATION_SYSTEM,
  buildGenerationPrompt,
  parseGenerationJson,
  type GeneratedQuestionDraft,
} from "./prompts";

export type GenerationStage =
  | "reading"
  | "asking"
  | "checking"
  | "done"
  | "cancelled"
  | "failed";

export type GenerationProgress = {
  stage: GenerationStage;
  label: string;
  percent: number;
};

export type GenerateInput = {
  courseTitle: string;
  topicTitle: string | null;
  source: Pick<Source, "id" | "title" | "text">;
  chunks?: Chunk[];
  count: number;
  signal: AbortSignal;
  onProgress?: (progress: GenerationProgress) => void;
  /** Injected for tests; defaults to the real browser-direct client. */
  chatFn?: (request: ChatRequest) => Promise<string>;
  persistRaw?: typeof saveAiRawResponse;
};

export type GenerationResult =
  | { ok: true; drafts: GeneratedQuestionDraft[]; rawId: string | null }
  | { ok: false; reason: string; cancelled: boolean };

/**
 * One request, one validation, one result. Nothing is written until the whole
 * set validates, so cancelling or failing leaves no partial questions behind.
 *
 * Bulk question generation is a hosted-credits feature (SPEC §14.5, §14.7).
 * The request is tagged `bulk_generation`; the transport refuses it for BYO
 * keys with a `locked` error before any key is read or network call is made.
 * Pure parsing remains usable for hosted results and tests.
 */
export async function generateQuestions(input: GenerateInput): Promise<GenerationResult> {
  const progress = (stage: GenerationStage, label: string, percent: number) =>
    input.onProgress?.({ stage, label, percent });

  try {
    progress("reading", "Reading the source", 10);
    const sourceText = input.chunks?.length
      ? input.chunks.map((chunk) => chunk.text).join("\n\n")
      : input.source.text;
    if (!sourceText.trim()) {
      progress("failed", "This source has no text to work from", 100);
      return { ok: false, reason: "This source has no text to work from.", cancelled: false };
    }
    if (input.signal.aborted) {
      progress("cancelled", "Cancelled", 100);
      return { ok: false, reason: "Cancelled.", cancelled: true };
    }

    progress("asking", "Writing questions", 40);
    const chatFn = input.chatFn ?? chat;
    const raw = await chatFn({
      feature: "bulk_generation",
      system: GENERATION_SYSTEM,
      messages: [
        {
          role: "user",
          text: buildGenerationPrompt({
            courseTitle: input.courseTitle,
            topicTitle: input.topicTitle,
            sourceTitle: input.source.title,
            sourceText,
            count: input.count,
          }),
        },
      ],
      json: true,
      temperature: 0.4,
      maxOutputTokens: 2400,
      signal: input.signal,
      timeoutMs: 60_000,
    });

    if (input.signal.aborted) {
      progress("cancelled", "Cancelled", 100);
      return { ok: false, reason: "Cancelled.", cancelled: true };
    }

    progress("checking", "Checking every question", 80);
    const drafts = parseGenerationJson(raw);
    const persistRaw = input.persistRaw ?? saveAiRawResponse;
    const rawId = drafts
      ? await persistRaw({
          kind: "generation",
          model: getAiConfig().model,
          text: raw,
        }).catch(() => null)
      : null;

    if (!drafts || drafts.length === 0) {
      progress("failed", "The model did not return usable questions", 100);
      return {
        ok: false,
        reason: "The model returned an answer that was not a usable question set. Try again.",
        cancelled: false,
      };
    }

    progress("done", `${drafts.length} questions ready`, 100);
    return { ok: true, drafts, rawId };
  } catch (error) {
    if (input.signal.aborted) {
      progress("cancelled", "Cancelled", 100);
      return { ok: false, reason: "Cancelled. No questions were saved.", cancelled: true };
    }
    progress("failed", describeAiError(error), 100);
    return { ok: false, reason: describeAiError(error), cancelled: false };
  }
}
