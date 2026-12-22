import { describe, expect, it } from "vitest";

import type { NoteBlock } from "@/lib/database/manan/schema";
import {
  BLOCK_TYPES,
  blockPlainText,
  blocksToMarkdown,
  createBlock,
  isBlockType,
  normaliseBlocks,
  summaryOf,
} from "./blocks";

describe("block model edge cases", () => {
  it("recognises only the frozen block types", () => {
    for (const type of BLOCK_TYPES) expect(isBlockType(type)).toBe(true);
    expect(isBlockType("video")).toBe(false);
    expect(isBlockType(null)).toBe(false);
    expect(isBlockType(3)).toBe(false);
  });

  it("creates a usable default for every block type", () => {
    for (const type of BLOCK_TYPES) {
      const block = createBlock(type, "Seed");
      expect(block.type).toBe(type);
      expect(block.id).toBeTruthy();
    }
    expect(createBlock("list", "one\ntwo").items).toEqual(["one", "two"]);
    expect(createBlock("list").items).toEqual([""]);
    expect(createBlock("heading", "Title", ).level).toBe(2);
    expect(createBlock("callout").tone).toBe("note");
    expect(createBlock("image")).toMatchObject({ blobId: null, alt: "", caption: "" });
    expect(createBlock("divider")).not.toHaveProperty("text");
  });

  it("reads plain text from malformed legacy rows without throwing", () => {
    expect(blockPlainText({ id: "l", type: "list", items: "nope" } as never)).toBe("");
    expect(blockPlainText({ id: "t", type: "table", rows: "nope" } as never)).toBe("");
    expect(blockPlainText({ id: "d", type: "divider" })).toBe("");
    expect(blockPlainText({ id: "p", type: "paragraph", text: 42 } as never)).toBe("");
    expect(blockPlainText({ id: "i", type: "image", alt: 1, caption: null } as never)).toBe("");
    expect(blockPlainText({ id: "i", type: "image", alt: "Map" })).toBe("Map");
    expect(blockPlainText({ id: "i", type: "image", caption: "Figure 1" })).toBe("Figure 1");
  });

  it("exports every block form to Markdown", () => {
    const markdown = blocksToMarkdown("Everything", [
      createBlock("heading", "  Deep  "),
      { id: "h1", type: "heading", text: "Too high", level: 9 },
      { id: "h0", type: "heading", text: "Too low", level: 0 },
      { id: "empty-h", type: "heading", text: "   " },
      { id: "quote", type: "quote", text: "first\nsecond" },
      { id: "empty-quote", type: "quote", text: "  " },
      { id: "callout", type: "callout", text: "one\ntwo" },
      { id: "empty-callout", type: "callout", text: "" },
      { id: "code", type: "code", text: "const x = 1;" },
      { id: "maths", type: "maths", text: "x^2" },
      { id: "table", type: "table", rows: [["a", "b"], ["1", "2"]] },
      { id: "empty-table", type: "table", rows: [] },
      { id: "list", type: "list", items: [" one ", "two"] },
      { id: "empty-list", type: "list", items: ["  "] },
      { id: "image", type: "image", blobId: "b1", alt: "Graph", caption: "  Peak  " },
      { id: "image-no-caption", type: "image", blobId: "b2", alt: "Plain" },
      { id: "image-no-blob", type: "image", blobId: null, alt: "Missing", caption: "Skip" },
      { id: "image-bad-alt", type: "image", blobId: "b3", alt: 7 as never },
      { id: "divider", type: "divider" },
      { id: "para", type: "paragraph", text: "  Body  " },
      { id: "empty-para", type: "paragraph", text: "   " },
    ]);

    expect(markdown).toContain("## Deep");
    expect(markdown).toContain("###### Too high");
    expect(markdown).toContain("## Too low");
    expect(markdown).toContain("> first\n> second");
    expect(markdown).toContain("> **Note:** one");
    expect(markdown).toContain("```\nconst x = 1;\n```");
    expect(markdown).toContain("$$\nx^2\n$$");
    expect(markdown).toContain("| a | b |");
    expect(markdown).toContain("| --- | --- |");
    expect(markdown).toContain("- one");
    expect(markdown).toContain("![Graph](manan-image-b1)");
    expect(markdown).toContain("*Peak*");
    expect(markdown).toContain("![Plain](manan-image-b2)");
    expect(markdown).toContain("![image](manan-image-b3)");
    expect(markdown).toContain("*Skip*");
    expect(markdown).toContain("---");
    expect(markdown).toContain("Body");
    expect(markdown.endsWith("\n")).toBe(true);
  });

  it("summarises and truncates a note", () => {
    expect(summaryOf([], 10)).toBe("");
    expect(summaryOf([{ id: "p", type: "paragraph", text: "  lots   of\nspace " }])).toBe(
      "lots of space",
    );
    expect(summaryOf([{ id: "p", type: "paragraph", text: "abcdef" }], 3)).toBe("abc…");
  });

  it("repairs legacy blocks and keeps known fields", () => {
    expect(normaliseBlocks(null as never)).toHaveLength(1);
    expect(normaliseBlocks([])).toHaveLength(1);

    const blocks = normaliseBlocks([
      null as never,
      { id: "", type: "unknown", text: "kept" },
      { id: "heading", type: "heading", text: "Title" },
      { id: "image", type: "image", blobId: "b9", alt: "Diagram" },
    ] as NoteBlock[]);

    expect(blocks).toHaveLength(3);
    expect(blocks[0]).toMatchObject({ type: "paragraph", text: "kept" });
    expect(blocks[0].id).toBeTruthy();
    expect(blocks[1]).toMatchObject({ id: "heading", type: "heading", text: "Title" });
    expect(blocks[2]).toMatchObject({ type: "image", blobId: "b9", alt: "Diagram" });
  });
});
