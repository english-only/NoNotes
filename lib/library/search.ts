/**
 * Library search. Pure and dependency-free: the screen loads notes and
 * sources, this ranks them. Unicode-aware so Devanagari, CJK and accented
 * Latin all match (I18N-01); no ASCII-only tokenizer.
 */

export type LibraryDoc = {
  id: string;
  kind: "note" | "source";
  title: string;
  text: string;
  href: string;
  courseId: string;
  topicId: string | null;
  updatedAt: number;
};

export type LibraryHit = LibraryDoc & { score: number };

/**
 * NFKC normalisation, lowercase, then runs of letters and numbers.
 * A run of CJK characters is also indexed as overlapping bigrams so a
 * two-character query matches inside a longer run.
 */
export function tokenize(text: string): string[] {
  const normalised = text.normalize("NFKC").toLowerCase();
  // `\p{M}` is required: Devanagari vowel signs and other marks are not
  // letters, so without it a word splits at every matra.
  const runs = normalised.match(/[\p{L}\p{M}\p{N}]+/gu) ?? [];
  const tokens: string[] = [];
  for (const run of runs) {
    if (run.length < 2) continue;
    tokens.push(run);
    if (/[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]/.test(run) && run.length > 2) {
      for (let index = 0; index < run.length - 1; index += 1) {
        tokens.push(run.slice(index, index + 2));
      }
    }
  }
  return tokens;
}

export function makeDoc(doc: Omit<LibraryDoc, "text"> & { text: string }): LibraryDoc {
  return doc;
}

/** Ranks title matches above body matches, then by term coverage. */
export function searchLibrary(docs: LibraryDoc[], query: string, limit = 40): LibraryHit[] {
  const trimmed = query.trim();
  if (!trimmed) return [];
  const terms = tokenize(trimmed);
  if (!terms.length) return [];

  const hits: LibraryHit[] = [];
  for (const doc of docs) {
    const title = doc.title.normalize("NFKC").toLowerCase();
    const body = doc.text.normalize("NFKC").toLowerCase();
    let score = 0;
    let matched = 0;

    for (const term of terms) {
      const inTitle = title.includes(term);
      const inBody = body.includes(term);
      if (inTitle || inBody) matched += 1;
      if (inTitle) score += 6;
      if (inBody) score += 2;
      if (title.startsWith(term)) score += 4;
    }

    if (matched === 0) continue;
    const coverage = matched / terms.length;
    if (coverage < 0.5) continue;
    score += coverage * 4;
    hits.push({ ...doc, score: score + Math.min(doc.text.length / 100_000, 0.5) });
  }

  return hits
    .sort((a, b) => b.score - a.score || b.updatedAt - a.updatedAt)
    .slice(0, limit);
}

/** The first line around a match, for the result row. */
export function excerptAround(text: string, query: string, radius = 70): string {
  const terms = tokenize(query);
  const plain = text.replace(/\s+/g, " ").trim();
  if (!plain) return "";
  const lower = plain.toLowerCase();
  for (const term of terms) {
    const index = lower.indexOf(term);
    if (index === -1) continue;
    const start = Math.max(0, index - radius);
    const end = Math.min(plain.length, index + term.length + radius);
    return `${start > 0 ? "…" : ""}${plain.slice(start, end).trim()}${end < plain.length ? "…" : ""}`;
  }
  return plain.slice(0, radius * 2);
}
