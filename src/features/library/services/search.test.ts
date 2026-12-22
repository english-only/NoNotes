import { describe, expect, it } from "vitest";

import { excerptAround, searchLibrary, tokenize, type LibraryDoc } from "./search";

function doc(partial: Partial<LibraryDoc> & Pick<LibraryDoc, "id" | "title">): LibraryDoc {
  return {
    kind: "note",
    text: "",
    href: `/library/note/${partial.id}`,
    courseId: "c1",
    topicId: null,
    updatedAt: 1,
    ...partial,
  };
}

describe("library search", () => {
  it("tokenizes Unicode scripts and keeps numbers", () => {
    expect(tokenize("HSC 2026 – Équations")).toEqual(["hsc", "2026", "équations"]);
    expect(tokenize("细胞结构")).toContain("细胞结构");
    expect(tokenize("रासायनिक अभिक्रिया")).toEqual(["रासायनिक", "अभिक्रिया"]);
  });

  it("ranks a title match above a body match", () => {
    const hits = searchLibrary(
      [
        doc({ id: "a", title: "Series and sequences", text: "arithmetic" }),
        doc({ id: "b", title: "Arithmetic", text: "series and sequences explained" }),
      ],
      "series",
    );
    expect(hits[0].id).toBe("a");
  });

  it("matches Devanagari and CJK content", () => {
    const docs = [
      doc({ id: "hi", title: "रसायन", text: "अभिक्रिया की दर" }),
      doc({ id: "zh", title: "生物学", text: "细胞结构包括细胞膜" }),
    ];
    expect(searchLibrary(docs, "अभिक्रिया")[0].id).toBe("hi");
    expect(searchLibrary(docs, "细胞")[0].id).toBe("zh");
  });

  it("returns nothing for a query with no matching term", () => {
    expect(searchLibrary([doc({ id: "a", title: "Physics" })], "economics")).toEqual([]);
    expect(searchLibrary([doc({ id: "a", title: "Physics" })], "   ")).toEqual([]);
  });

  it("excerpts around the first match", () => {
    const text = "A long opening sentence that goes on. The mitochondrion is the site of respiration.";
    expect(excerptAround(text, "mitochondrion")).toContain("mitochondrion is the site");
  });
});
