import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { contentKey, parse, type Word } from "./core";
import {
  getUsageContextGuide,
  guideSegments,
  sameGuideHeadword,
} from "./usage-context-guide";
import {
  getContextIllustration,
  getUsage,
  vocabularyLookupText,
  normalizeVocabularyLookup,
} from "./usage";

const words = parse(readFileSync("public/data/vocabulary.txt", "utf8"));
const fixture = (word: string, other: Partial<Word> = {}): Word => ({
  id: "test",
  word,
  meaning_vi: "nghĩa thử",
  example_en: "",
  example_vi: "",
  ...other,
});
describe("Reviewed context guides for every existing selected sense", () => {
  it("covers all5622 current entries with exact two contexts, meaning/POS and scoped source evidence", () => {
    expect(words).toHaveLength(5622);
    for (const word of words) {
      const before = structuredClone(word);
      const guide = getUsageContextGuide(word, true)!;
      expect(guide, word.id).toBeDefined();
      expect(guide.wordId).toBe(word.id);
      expect(guide.meaning).toBe(word.meaning_vi);
      expect(guide.partOfSpeech).toBe(word.part_of_speech);
      expect(guide.situations).toHaveLength(2);
      expect(guide.situations[0].en).toBe(word.example_en);
      expect(guide.situations[0].vi).toBe(word.example_vi);
      expect(guide.situations[1].en).not.toBe(word.example_en);
      expect(guide.sources.length).toBeGreaterThan(0);
      expect(guide.patterns.length).toBeGreaterThan(0);
      for (const situation of guide.situations)
        expect(situation.segments.map((s) => s.text).join("")).toBe(
          situation.en,
        );
      expect(word).toEqual(before);
    }
  }, 20000);
  it("does not inherit a guide after sense/POS edits or mark a personal example as reviewed", () => {
    const word = words.find((w) => w.id === "achieve-01")!;
    expect(
      getUsageContextGuide({ ...word, meaning_vi: "nghĩa khác" }),
    ).toBeUndefined();
    expect(
      getUsageContextGuide({ ...word, part_of_speech: "another POS" }),
    ).toBeUndefined();
    expect(
      getUsageContextGuide({ ...word, learning_status: "lookup" }),
    ).toBeUndefined();
    expect(
      getUsageContextGuide({
        ...word,
        example_en: "My own sentence to achieve a goal.",
      })?.originalReviewed,
    ).toBe(false);
    expect(getUsageContextGuide(word)?.originalReviewed).toBe(false);
    expect(contentKey(word, 4)).toBe(contentKey({ ...word }, 4));
  });
  it("keeps the original context explanation when a deeper publisher note is selected", () => {
    const word = words.find((w) => w.id === "run-verb-manage-01")!;
    const illustration = getContextIllustration(word)!;
    const guide = getUsageContextGuide(word)!;
    expect(guide.patterns).toEqual(illustration.patterns);
    for (const pattern of illustration.patterns)
      expect(vocabularyLookupText(word)).toContain(
        normalizeVocabularyLookup(pattern.form),
      );
    expect(guide.situations[1].en).toBe(illustration.example.en);
    expect(getUsage(word)).toBeDefined();
  });
  it("highlights whole declared words/phrases without altering punctuation, Unicode or accepted answers", () => {
    const word = fixture("run");
    const sentence =
      "Run, then run. Brunch and runway are different. érun run字.";
    expect(
      guideSegments(word, sentence)
        .filter((s) => s.focus)
        .map((s) => s.text),
    ).toEqual(["Run", "run"]);
    expect(
      guideSegments(
        fixture("May", { case_sensitive: "true" }),
        "May may be warm.",
      )
        .filter((s) => s.focus)
        .map((s) => s.text),
    ).toEqual(["May"]);
    const special = fixture("C++");
    expect(
      guideSegments(special, "C++ is different from C.")
        .filter((s) => s.focus)
        .map((s) => s.text),
    ).toEqual(["C++"]);
    const phrase = fixture("look up");
    expect(
      guideSegments(phrase, "Please look up the word.")
        .filter((s) => s.focus)
        .map((s) => s.text),
    ).toEqual(["look up"]);
    expect(
      guideSegments(word, sentence)
        .map((s) => s.text)
        .join(""),
    ).toBe(sentence);
  });
  it("compares only explicit same headwords and aliases, not inflections or case-sensitive proper words", () => {
    expect(
      sameGuideHeadword(
        fixture("run"),
        fixture("run", { meaning_vi: "điều hành" }),
      ),
    ).toBe(true);
    expect(
      sameGuideHeadword(
        fixture("neighbour", { preferred_us_spelling: "neighbor" }),
        fixture("neighbor"),
      ),
    ).toBe(true);
    expect(
      sameGuideHeadword(
        fixture("go", { accepted_answers: "went" }),
        fixture("went"),
      ),
    ).toBe(false);
    expect(
      sameGuideHeadword(
        fixture("May", { case_sensitive: "true" }),
        fixture("may"),
      ),
    ).toBe(false);
  });
});
