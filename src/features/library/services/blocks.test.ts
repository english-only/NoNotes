import { describe, expect, it } from "vitest";

import {
  blockPlainText,
  blocksToMarkdown,
  createBlock,
  normaliseBlocks,
  summaryOf,
} from "./blocks";

describe("note blocks", () => {
  it("creates each frozen block type with usable defaults", () => {
    expect(createBlock("heading", "Title").type).toBe("heading");
    expect(createBlock("list", "one\ntwo").items).toEqual(["one", "two"]);
    expect(createBlock("table").rows).toHaveLength(2);
    expect(createBlock("divider")).not.toHaveProperty("text");
  });

  it("exports maths as LaTeX and tables as Markdown", () => {
    const markdown = blocksToMarkdown("Functions", [
      createBlock("heading", "Domain"),
      { id: "m", type: "maths", text: "f(x) = x^2" },
      { id: "t", type: "table", rows: [["x", "f(x)"], ["2", "4"]] },
    ]);
    expect(markdown).toContain("## Domain");
    expect(markdown).toContain("$$\nf(x) = x^2\n$$");
    expect(markdown).toContain("| x | f(x) |");
    expect(markdown).toContain("| --- | --- |");
  });

  it("normalises a legacy or empty block list", () => {
    expect(normaliseBlocks([])).toHaveLength(1);
    const blocks = normaliseBlocks([
      { id: "", type: "unknown" } as never,
      { id: "keep", type: "quote", text: "Evidence, not adjectives." },
    ]);
    expect(blocks).toHaveLength(2);
    expect(blocks[0].type).toBe("paragraph");
    expect(blocks[1].text).toBe("Evidence, not adjectives.");
  });

  it("keeps an image block as a blob reference and exports it as Markdown", () => {
    const image = createBlock("image");
    expect(image.blobId).toBeNull();
    const markdown = blocksToMarkdown("Figures", [
      { id: "i", type: "image", blobId: "blob-1", alt: "A parabola", caption: "Turning point" },
    ]);
    expect(markdown).toContain("![A parabola](manan-image-blob-1)");
    expect(markdown).toContain("*Turning point*");
    expect(
      blockPlainText({ id: "i", type: "image", alt: "A parabola", caption: "Turning point" }),
    ).toBe("A parabola — Turning point");
  });

  it("normalises an image block without dropping its blob", () => {
    const [block] = normaliseBlocks([
      { id: "i", type: "image", blobId: "blob-9", alt: "Diagram" },
    ]);
    expect(block.type).toBe("image");
    expect(block.blobId).toBe("blob-9");
  });

  it("summarises a note without markup", () => {
    expect(summaryOf([createBlock("paragraph", "A short note about belonging.")])).toBe(
      "A short note about belonging.",
    );
  });
});
