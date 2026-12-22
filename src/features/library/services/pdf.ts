/**
 * Browser-side PDF reading for the Library. Returns page text and real page
 * anchors, reports progress, and can be cancelled. The older extractor in
 * `lib/ingestion` stays untouched; this wrapper exists because the Library
 * needs a page map and a cancel path, which that API does not expose.
 */

import type { PageAnchor } from "@/lib/database/manan/schema";

import {
  buildPageAnchors,
  describePdfFailure,
  PDF_SOURCE_LIMIT,
  validatePdfSize,
} from "./import";

export type PdfReadResult = {
  text: string;
  pages: string[];
  anchors: PageAnchor[];
  pageCount: number;
  title: string | null;
};

const PAGE_CONCURRENCY = 6;

export async function readPdf(
  file: File,
  options: { signal?: AbortSignal; onProgress?: (done: number, total: number) => void } = {},
): Promise<PdfReadResult> {
  const sizeError = validatePdfSize(file.size);
  if (sizeError) throw new Error(sizeError.message);
  if (file.size > PDF_SOURCE_LIMIT) throw new Error("That PDF is too large.");

  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = new URL(
    "pdfjs-dist/build/pdf.worker.min.mjs",
    import.meta.url,
  ).toString();

  const data = new Uint8Array(await file.arrayBuffer());

  let loading;
  try {
    loading = pdfjs.getDocument({ data });
    const document = await loading.promise;
    const pageCount = document.numPages;
    if (!pageCount) throw new Error("PDF has no pages.");
    if (options.signal?.aborted) throw new DOMException("Cancelled", "AbortError");

    const pageTexts = new Array<string>(pageCount).fill("");
    let done = 0;
    const queue = Array.from({ length: pageCount }, (_, index) => index);

    const worker = async () => {
      while (queue.length) {
        if (options.signal?.aborted) throw new DOMException("Cancelled", "AbortError");
        const index = queue.shift();
        if (index === undefined) break;
        const page = await document.getPage(index + 1);
        const content = await page.getTextContent();
        let text = "";
        let lastY: number | null = null;
        for (const item of content.items) {
          if (!("str" in item) || typeof item.str !== "string") continue;
          const y = Array.isArray(item.transform) ? item.transform[5] : null;
          if (lastY !== null && y !== null && Math.abs(y - lastY) > 5) text += "\n";
          else if (lastY !== null && text && !text.endsWith("\n")) text += " ";
          text += item.str;
          if (y !== null) lastY = y;
        }
        pageTexts[index] = text.trim();
        done += 1;
        options.onProgress?.(done, pageCount);
        page.cleanup();
      }
    };

    await Promise.all(
      Array.from({ length: Math.min(PAGE_CONCURRENCY, pageCount) }, () => worker()),
    );

    const { text, anchors } = buildPageAnchors(pageTexts);
    if (!text.trim()) {
      throw new Error(`“${file.name}” has no readable text. It may be a scan.`);
    }

    let title: string | null = null;
    try {
      const metadata = await document.getMetadata();
      const value = metadata.info && "Title" in metadata.info ? metadata.info.Title : null;
      if (typeof value === "string" && value.trim()) title = value.trim();
    } catch {
      // Best effort only.
    }

    await document.cleanup();
    return { text, pages: pageTexts, anchors, pageCount, title };
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") throw error;
    const described = describePdfFailure(error, file.name);
    throw new Error(described.message);
  } finally {
    await loading?.destroy().catch(() => {});
  }
}
