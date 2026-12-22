import { describe, expect, it } from "vitest";

import {
  buildPageAnchors,
  byteLength,
  describePdfFailure,
  formatBytes,
  pageForOffset,
  suggestTitle,
  uniqueTitle,
  validatePdfSize,
  validateTextSource,
} from "./import";

describe("library import rules", () => {
  it("refuses empty and oversized text with a stated limit", () => {
    expect(validateTextSource("   ")?.code).toBe("empty");
    const huge = "a".repeat(2 * 1024 * 1024 + 1);
    const error = validateTextSource(huge);
    expect(error?.code).toBe("too-large");
    expect(error?.message).toContain("2.0 MB");
    expect(validateTextSource("A short paragraph.")).toBeNull();
  });

  it("measures UTF-8 bytes, not code units", () => {
    expect(byteLength("é")).toBe(2);
    expect(formatBytes(2048)).toBe("2 KB");
  });

  it("validates PDF size and extension", () => {
    expect(validatePdfSize(0)?.code).toBe("empty");
    expect(validatePdfSize(71 * 1024 * 1024)?.code).toBe("too-large");
    expect(validatePdfSize(1000)).toBeNull();
  });

  it("keeps page starts accurate across empty pages", () => {
    const { text, anchors } = buildPageAnchors(["First page", "", "Third page"]);
    expect(text).toBe("First page\n\n\n\nThird page");
    expect(anchors).toHaveLength(2);
    expect(anchors[0]).toEqual({ page: 1, start: 0 });
    expect(anchors[1].page).toBe(3);
    expect(text.slice(anchors[1].start)).toBe("Third page");
    expect(pageForOffset(anchors, 0)).toBe(1);
    expect(pageForOffset(anchors, anchors[1].start + 2)).toBe(3);
  });

  it("never overwrites a duplicate name", () => {
    expect(uniqueTitle("Notes", [])).toBe("Notes");
    expect(uniqueTitle("Notes", ["notes"])).toBe("Notes (2)");
    expect(uniqueTitle("Notes", ["Notes", "Notes (2)"])).toBe("Notes (3)");
  });

  it("suggests a title from a file, a URL or the first line", () => {
    expect(suggestTitle({ fileName: "Module 4 Notes.pdf" })).toBe("Module 4 Notes");
    expect(suggestTitle({ url: "https://example.com/study/series-and-sequences" })).toBe(
      "series and sequences",
    );
    expect(suggestTitle({ text: "\n# Belonging\nBody" })).toBe("Belonging");
    expect(suggestTitle({ text: "   " })).toBe("Untitled source");
  });

  it("names the page or the file in a parse failure", () => {
    expect(describePdfFailure(new Error("password required"), "paper.pdf").message).toContain(
      "password-protected",
    );
    expect(describePdfFailure(new Error("no readable text"), "scan.pdf").code).toBe(
      "image-only-pdf",
    );
    expect(describePdfFailure(new Error("boom"), "paper.pdf").message).toContain("paper.pdf");
  });
});
