import { describe, expect, it } from "vitest";
import { empty, merge, type Word } from "./core";
import { findWordFamily, morphologicalRoot } from "./word-family";

function w(id: string, word: string, pos: string, meaning: string): Word {
  return {
    id,
    word,
    part_of_speech: pos,
    meaning_vi: meaning,
    example_en: `Example with ${word}.`,
    example_vi: `Ví dụ với ${word}.`,
    learning_status: "ready",
  };
}

describe("Morphological word family grouping", () => {
  it("groups real derivational siblings from the corpus without inventing words", () => {
    const state = merge(
      empty(),
      [
        w("e1", "economy", "noun", "nền kinh tế"),
        w("e2", "economic", "adjective", "thuộc kinh tế"),
        w("e3", "economical", "adjective", "tiết kiệm"),
        w("e4", "economist", "noun", "nhà kinh tế học"),
        w("c1", "create", "verb", "tạo ra"),
        w("c2", "creation", "noun", "sự tạo ra"),
        w("c3", "creative", "adjective", "sáng tạo"),
        w("m1", "man", "noun", "đàn ông"),
        w("m2", "manage", "verb", "quản lý"),
      ],
      "default",
    );

    const econFamily = findWordFamily(state.entries["e1"], state.entries);
    expect(econFamily.map((x) => x.word)).toEqual([
      "economic",
      "economical",
      "economist",
    ]);

    const createFamily = findWordFamily(state.entries["c1"], state.entries);
    expect(createFamily.map((x) => x.word)).toEqual(["creation", "creative"]);

    // Short word "man" (< 4 chars) does not falsely match "manage"
    expect(morphologicalRoot("man")).toBe("");
    expect(findWordFamily(state.entries["m1"], state.entries)).toEqual([]);
  });
});
