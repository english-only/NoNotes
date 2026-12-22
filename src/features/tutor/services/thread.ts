/**
 * Thread helpers: titles, citation matching, day grouping and the honest
 * no-key fallback. Pure, so the screen stays a view.
 */

import type { TutorCitation, TutorMessage, TutorMode } from "@/lib/database/manan/schema";
import { dateKey, formatShortDate } from "@/utils/dates";
import type { TutorMaterial } from "./context";

const SOURCES_LINE = /^\s*sources?\s*:\s*(.+)$/gim;

/** A title from the first question, short enough for a list row. */
export function suggestTitle(question: string): string {
  const clean = question.replace(/\s+/g, " ").trim().replace(/[?.!]+$/, "");
  if (!clean) return "New thread";
  const firstSentence = clean.split(/(?<=[.!?])\s/)[0] ?? clean;
  const text = firstSentence.length > 64 ? `${firstSentence.slice(0, 61)}…` : firstSentence;
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/**
 * Pulls the required `Sources:` line out of an answer. The visible answer no
 * longer repeats the titles as plain text; they become citation chips.
 */
export function extractSourcesLine(answer: string): { text: string; titles: string[] } {
  const titles: string[] = [];
  const text = answer
    .replace(SOURCES_LINE, (_match, list: string) => {
      if (!/^\s*none\s*$/i.test(list)) {
        for (const title of list.split(/,|;/)) {
          const clean = title.trim().replace(/^["“]|["”]$/g, "");
          if (clean && !titles.some((known) => known.toLowerCase() === clean.toLowerCase())) {
            titles.push(clean);
          }
        }
      }
      return "";
    })
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  return { text, titles };
}

/**
 * Citations are the materials whose titles the answer names, plus any title in
 * the `Sources:` line. Only material the model actually received can be cited.
 */
export function citationsForAnswer(
  answer: string,
  materials: TutorMaterial[],
): TutorCitation[] {
  const { titles } = extractSourcesLine(answer);
  const lowerAnswer = answer.toLowerCase();
  const chosen: TutorCitation[] = [];
  const seen = new Set<string>();

  for (const material of materials) {
    const key = `${material.kind}:${material.id}`;
    if (seen.has(key)) continue;
    const title = material.title.trim();
    if (title.length < 4) continue;
    const named =
      titles.some((entry) => entry.toLowerCase() === title.toLowerCase()) ||
      lowerAnswer.includes(title.toLowerCase());
    if (!named) continue;
    seen.add(key);
    chosen.push(
      material.kind === "note"
        ? { noteId: material.id, title }
        : { sourceId: material.id, title },
    );
  }
  return chosen;
}

export type MessageGroup = { key: string; label: string; messages: TutorMessage[] };

/** Groups a thread by calendar day, oldest first. */
export function groupMessagesByDay(messages: TutorMessage[], today = new Date()): MessageGroup[] {
  const groups: MessageGroup[] = [];
  const todayKey = dateKey(today);
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);
  const yesterdayKey = dateKey(yesterday);

  for (const message of messages) {
    const key = dateKey(new Date(message.createdAt));
    const label =
      key === todayKey
        ? "Today"
        : key === yesterdayKey
          ? "Yesterday"
          : formatShortDate(new Date(message.createdAt));
    const last = groups[groups.length - 1];
    if (last && last.key === key) last.messages.push(message);
    else groups.push({ key, label, messages: [message] });
  }
  return groups;
}

/**
 * The non-AI path (SPEC [14.5]). It names what the tutor would read and the
 * question it would ask. It never invents an answer.
 */
export function fallbackQuestion(input: {
  mode: TutorMode;
  query: string;
  topicTitle?: string | null;
  materialTitles?: string[];
}): string {
  const subject = input.topicTitle?.trim() || "this topic";
  const titles = input.materialTitles?.filter(Boolean) ?? [];
  if (input.mode === "socratic") {
    return titles.length
      ? `Before I say anything about ${subject}: what does "${titles[0]}" already tell you, in one sentence?`
      : `Before I say anything about ${subject}: what is your first attempt, in one sentence?`;
  }
  return titles.length
    ? `I would answer from ${titles.slice(0, 2).join(" and ")}. Add a key in Settings to read the answer.`
    : `There is no material for ${subject} yet. Add a note or a source in the Library first.`;
}

/** The most recent learner question, for retry and the no-key preview. */
export function lastLearnerQuestion(messages: TutorMessage[]): string {
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    if (messages[index].role === "learner") return messages[index].text;
  }
  return "";
}

export function messageTime(timestamp: number): string {
  return new Intl.DateTimeFormat("en-AU", {
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(timestamp));
}
