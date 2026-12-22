/**
 * Pure import rules for the Library. No database, no DOM: everything here is
 * testable and every screen uses the same limits (SPEC [10.2], [10.10], [10.11]).
 */

import type { PageAnchor } from "@/lib/database/manan/schema";

export const TEXT_SOURCE_LIMIT = 2 * 1024 * 1024; // 2 MB of text
export const PDF_SOURCE_LIMIT = 70 * 1024 * 1024; // 70 MB, same as the extractor
export const MAX_PAGE_COUNT = 600;

export type ImportFailure = {
  code:
    | "empty"
    | "too-large"
    | "unsupported-type"
    | "encrypted-pdf"
    | "image-only-pdf"
    | "no-pages"
    | "parse-failed"
    | "no-text";
  message: string;
};

export function byteLength(text: string): number {
  if (typeof TextEncoder !== "undefined") return new TextEncoder().encode(text).length;
  return text.length * 2;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function validateTextSource(text: string): ImportFailure | null {
  if (!text.trim()) {
    return { code: "empty", message: "Add some text before you import it." };
  }
  if (byteLength(text) > TEXT_SOURCE_LIMIT) {
    return {
      code: "too-large",
      message: `That text is ${formatBytes(byteLength(text))}. A pasted source can be up to ${formatBytes(TEXT_SOURCE_LIMIT)}.`,
    };
  }
  return null;
}

export function validatePdfSize(bytes: number): ImportFailure | null {
  if (bytes === 0) {
    return { code: "empty", message: "That file is empty." };
  }
  if (bytes > PDF_SOURCE_LIMIT) {
    return {
      code: "too-large",
      message: `That PDF is ${formatBytes(bytes)}. The limit is ${formatBytes(PDF_SOURCE_LIMIT)}.`,
    };
  }
  return null;
}

export function validatePdfFileName(name: string): ImportFailure | null {
  if (!/\.pdf$/i.test(name)) {
    return { code: "unsupported-type", message: "Choose a PDF file. Other file types are not supported yet." };
  }
  return null;
}

/**
 * Joins extracted pages and records where each page starts in the joined
 * string, so the source viewer can jump to a page and a chunk can name one.
 */
export function buildPageAnchors(pages: string[]): { text: string; anchors: PageAnchor[] } {
  const anchors: PageAnchor[] = [];
  let text = "";
  pages.forEach((page, index) => {
    const clean = page.trim();
    if (index > 0) text += "\n\n";
    if (clean) {
      anchors.push({ page: index + 1, start: text.length });
      text += clean;
    }
  });
  return { text, anchors };
}

/**
 * Duplicate names never overwrite (SPEC [10.10]): "Notes" → "Notes (2)".
 * Comparison is case-insensitive and ignores a trailing extension.
 */
export function uniqueTitle(desired: string, existing: string[]): string {
  const base = desired.trim() || "Untitled";
  const taken = new Set(existing.map((name) => name.trim().toLowerCase()));
  if (!taken.has(base.toLowerCase())) return base;
  let counter = 2;
  while (taken.has(`${base} (${counter})`.toLowerCase())) counter += 1;
  return `${base} (${counter})`;
}

/** Title from a pasted line, a URL, or a filename. */
export function suggestTitle(input: { text?: string; url?: string; fileName?: string }): string {
  if (input.fileName) return input.fileName.replace(/\.pdf$/i, "").trim();
  if (input.url) {
    try {
      const url = new URL(input.url);
      const last = url.pathname.split("/").filter(Boolean).pop();
      if (last) return decodeURIComponent(last).replace(/[-_]+/g, " ").replace(/\.\w+$/, "");
      return url.hostname;
    } catch {
      return input.url;
    }
  }
  const firstLine = (input.text ?? "")
    .split("\n")
    .map((line) => line.replace(/^#+\s*/, "").trim())
    .find((line) => line.length > 0);
  return firstLine ? firstLine.slice(0, 80) : "Untitled source";
}

/**
 * Finds the page that owns an offset. Used when a chunk has no page of its
 * own and by the viewer's deep link.
 */
export function pageForOffset(anchors: PageAnchor[], offset: number): number | null {
  let page: number | null = null;
  for (const anchor of anchors) {
    if (anchor.start <= offset) page = anchor.page;
    else break;
  }
  return page;
}

/** A short, useful sentence for a failed parse. */
export function describePdfFailure(error: unknown, fileName: string): ImportFailure {
  const message = error instanceof Error ? error.message : String(error);
  if (/password|encrypt/i.test(message)) {
    return {
      code: "encrypted-pdf",
      message: `“${fileName}” is password-protected. Remove the password, then import it again.`,
    };
  }
  if (/no readable text|image-only|scanned/i.test(message)) {
    return {
      code: "image-only-pdf",
      message: `“${fileName}” has no selectable text. It is probably a scan. Import a text PDF, or paste the text instead.`,
    };
  }
  if (/no pages/i.test(message)) {
    return { code: "no-pages", message: `“${fileName}” has no pages.` };
  }
  return {
    code: "parse-failed",
    message: `“${fileName}” could not be read. The file is still selected, so you can try again.`,
  };
}
