/**
 * The note block model. A fixed set of blocks (SPEC [10.5]): heading,
 * paragraph, list, quote, callout, code, maths, table, divider. No other block
 * may be added without a decision entry.
 */

import { newId } from "@/utils/ids";
import type { NoteBlock } from "@/lib/database/manan/schema";

export const BLOCK_TYPES = [
  "heading",
  "paragraph",
  "list",
  "quote",
  "callout",
  "code",
  "maths",
  "table",
  "image",
  "divider",
] as const;

export type BlockType = (typeof BLOCK_TYPES)[number];

export const BLOCK_LABELS: Record<BlockType, string> = {
  heading: "Heading",
  paragraph: "Paragraph",
  list: "List",
  quote: "Quote",
  callout: "Callout",
  code: "Code",
  maths: "Maths",
  table: "Table",
  image: "Image",
  divider: "Divider",
};

export function isBlockType(value: unknown): value is BlockType {
  return typeof value === "string" && (BLOCK_TYPES as readonly string[]).includes(value);
}

export function createBlock(type: BlockType = "paragraph", text = ""): NoteBlock {
  switch (type) {
    case "list":
      return { id: newId(), type, items: text ? text.split("\n") : [""] };
    case "table":
      return {
        id: newId(),
        type,
        rows: [
          ["Column 1", "Column 2"],
          ["", ""],
        ],
      };
    case "divider":
      return { id: newId(), type };
    case "image":
      return { id: newId(), type, blobId: null, alt: "", caption: "" };
    case "heading":
      return { id: newId(), type, text, level: 2 };
    case "callout":
      return { id: newId(), type, text, tone: "note" };
    default:
      return { id: newId(), type, text };
  }
}

export function blockPlainText(block: NoteBlock): string {
  switch (block.type) {
    case "list":
      return Array.isArray(block.items) ? (block.items as string[]).join("\n") : "";
    case "table":
      return Array.isArray(block.rows)
        ? (block.rows as string[][]).map((row) => row.join(" | ")).join("\n")
        : "";
    case "divider":
      return "";
    case "image": {
      const alt = typeof block.alt === "string" ? block.alt : "";
      const caption = typeof block.caption === "string" ? block.caption : "";
      return [alt, caption].filter(Boolean).join(" — ");
    }
    default:
      return typeof block.text === "string" ? block.text : "";
  }
}

/** Markdown for the saved note. Maths stays LaTeX, as SPEC [10.6] requires. */
export function blocksToMarkdown(title: string, blocks: NoteBlock[]): string {
  const parts: string[] = [`# ${title}`, ""];
  for (const block of blocks) {
    const text = blockPlainText(block);
    switch (block.type) {
      case "heading": {
        const level = Math.min(6, Math.max(2, Number(block.level) || 2));
        if (text.trim()) parts.push(`${"#".repeat(level)} ${text.trim()}`, "");
        break;
      }
      case "list":
        if (text.trim()) {
          parts.push(...text.split("\n").map((item) => `- ${item.trim()}`), "");
        }
        break;
      case "quote":
        if (text.trim()) {
          parts.push(...text.split("\n").map((line) => `> ${line}`), "");
        }
        break;
      case "callout":
        if (text.trim()) {
          parts.push(...text.split("\n").map((line) => `> **Note:** ${line}`), "");
        }
        break;
      case "code":
        parts.push("```", text, "```", "");
        break;
      case "maths":
        parts.push("$$", text, "$$", "");
        break;
      case "table":
        if (Array.isArray(block.rows) && (block.rows as string[][]).length) {
          const rows = block.rows as string[][];
          parts.push(`| ${rows[0].join(" | ")} |`);
          parts.push(`| ${rows[0].map(() => "---").join(" | ")} |`);
          for (const row of rows.slice(1)) parts.push(`| ${row.join(" | ")} |`);
          parts.push("");
        }
        break;
      case "image": {
        const blobId = typeof block.blobId === "string" ? block.blobId : "";
        const alt = typeof block.alt === "string" ? block.alt : "image";
        const caption = typeof block.caption === "string" ? block.caption : "";
        if (blobId) parts.push(`![${alt}](manan-image-${blobId})`);
        if (caption.trim()) parts.push(`*${caption.trim()}*`);
        parts.push("");
        break;
      }
      case "divider":
        parts.push("---", "");
        break;
      default:
        if (text.trim()) parts.push(text.trim(), "");
    }
  }
  return parts.join("\n").trim() + "\n";
}

/** A one-line summary for the Library list. */
export function summaryOf(blocks: NoteBlock[], limit = 120): string {
  const text = blocks.map(blockPlainText).join(" ").replace(/\s+/g, " ").trim();
  return text.length > limit ? `${text.slice(0, limit)}…` : text;
}

/** Ensures a loaded legacy row has a usable block list. */
export function normaliseBlocks(blocks: NoteBlock[]): NoteBlock[] {
  if (!Array.isArray(blocks) || blocks.length === 0) return [createBlock("paragraph")];
  return blocks
    .filter((block): block is NoteBlock => Boolean(block) && typeof block === "object")
    .map((block) => {
      const type = isBlockType(block.type) ? block.type : "paragraph";
      return { ...createBlock(type), ...block, id: block.id || newId(), type };
    });
}
