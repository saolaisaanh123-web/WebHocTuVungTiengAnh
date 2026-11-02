import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { cloze, contentKey, grade, parse } from "./core";
import {
  americanExampleEntries,
  getAmericanExample,
} from "./american-examples";

const data = JSON.parse(
  readFileSync("data/authoring/american-example-notes-2026-11-01.json", "utf8"),
);
const words = parse(readFileSync("public/data/vocabulary.txt", "utf8"));
const byId = new Map(words.map((word) => [word.id, word]));
const originalReview = JSON.parse(
  readFileSync("data/authoring/source-update-2026-10.json", "utf8"),
);
const facts = JSON.parse(
  readFileSync("data/lexicons/american-oxford-2026-10.json", "utf8"),
).facts;
function canonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  if (value && typeof value === "object")
    return `{${Object.entries(value)
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
      .map(([key, value]) => `${JSON.stringify(key)}:${canonical(value)}`)
      .join(",")}}`;
  return JSON.stringify(value);
}

describe("entry-specific American example spelling notes", () => {
  it("requires an independent review bound to all examples and their receipts", () => {
    expect(data.review.status).toBe("reviewed");
    expect(data.review.authorId).toBeTruthy();
    expect(data.review.reviewerId).toBeTruthy();
    expect(data.review.authorId).not.toBe(data.review.reviewerId);
    expect(Number.isFinite(Date.parse(data.review.reviewedAt))).toBe(true);
    expect(
      createHash("sha256")
        .update(canonical({ entries: data.entries, sources: data.sources }))
        .digest("hex"),
    ).toBe(data.review.contentSha256);
  });

  it("uses explicit previously reviewed spellings and retains their actual source dates and access limits", () => {
    const sources = new Map<string, any>(
      data.sources.map((source: any) => [source.id, source]),
    );
    for (const source of data.sources) {
      if (source.sourceCheck !== "historical-receipt-only") continue;
      const alias = originalReview.americanSpellings.find(
        (row: any) => row.id === source.aliasEvidence.wordId,
      );
      expect(alias.word).toBe(source.aliasEvidence.british);
      expect(alias.preferred_us_spelling).toBe(source.aliasEvidence.american);
      expect(alias.part_of_speech).toBe(source.aliasEvidence.partOfSpeech);
      expect(alias.sourceURL).toBe(source.url);
      const receipt = originalReview.sources.find(
        (row: any) => row.url === source.url,
      );
      for (const field of ["title", "checkedAt", "sha256", "status"])
        expect(source[field]).toBe(receipt[field]);
      expect(
        facts.some((fact: any) =>
          Object.entries(source.americanFact).every(
            ([key, value]) => fact[key] === value,
          ),
        ),
      ).toBe(true);
    }
    for (const entry of americanExampleEntries) {
      const word = byId.get(entry.wordId)!;
      expect(word, entry.wordId).toBeDefined();
      expect(entry.originalEn).toBe(word.example_en);
      expect(entry.originalVi).toBe(word.example_vi);
      let edited = entry.originalEn;
      for (const change of entry.changes) {
        expect(edited).toContain(change.from);
        edited = edited.replace(change.from, change.to);
        expect(change.sourceIds.length).toBeGreaterThan(0);
        for (const id of change.sourceIds) expect(sources.has(id)).toBe(true);
      }
      expect(edited).toBe(entry.americanEn);
      expect(getAmericanExample(word)?.americanEn, entry.wordId).toBe(
        entry.americanEn,
      );
    }
    // The source proves practicing as the verb's -ing form; no noun practice
    // globally acquires the British verb spelling practise.
    expect(sources.get("oxford-practice-verb").literalForms).toContain(
      "practicing",
    );
    expect(sources.get("oxford-practice-verb").sourceCheck).toBe(
      "cached-body-hash-matched",
    );
  });

  it("preserves canonical examples, answer behavior and all skill content keys", () => {
    expect(americanExampleEntries).toHaveLength(19);
    for (const entry of americanExampleEntries) {
      const word = byId.get(entry.wordId)!;
      const before = structuredClone(word);
      const versions = [0, 1, 2, 3, 4, 5].map((skill) =>
        contentKey(word, skill),
      );
      const exercise = cloze(word);
      const answers = [word.word, "practice", "practise", "neighbor"].map(
        (answer) => grade(answer, word),
      );
      getAmericanExample(word);
      expect(word).toEqual(before);
      expect(cloze(word)).toBe(exercise);
      expect(
        [0, 1, 2, 3, 4, 5].map((skill) => contentKey(word, skill)),
      ).toEqual(versions);
      expect(
        [word.word, "practice", "practise", "neighbor"].map((answer) =>
          grade(answer, word),
        ),
      ).toEqual(answers);
    }
  });

  it("fails closed after a personal edit to ID, POS, meaning or either example", () => {
    const word = byId.get(americanExampleEntries[0].wordId)!;
    const edits: Record<string, string>[] = [
      { id: "personal" },
      { word: "other" },
      { part_of_speech: "other" },
      { meaning_vi: "nghĩa riêng" },
      { example_en: "A different example." },
      { example_vi: "Bản dịch khác." },
    ];
    for (const edit of edits)
      expect(getAmericanExample({ ...word, ...edit })).toBeUndefined();
    expect(
      getAmericanExample(
        words.find((word) => word.id === "ox-65fc87903cb2ce-01")!,
      ),
    ).toBeUndefined();
  });
});
