import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { contentKey, parse } from "./core";
import {
  getStudyContexts,
  getUsage,
  inspectUsageEntry,
  type UsageEntry,
} from "./usage";

const words = new Map(
  parse(readFileSync("public/data/vocabulary.txt", "utf8")).map((word) => [
    word.id,
    word,
  ]),
);
const additions: UsageEntry[] = ["r", "s", "t", "u"].flatMap((group) =>
  JSON.parse(readFileSync(`data/usage/group-${group}.json`, "utf8")),
);
const prior = [
  "a",
  "b",
  "c",
  "d",
  "e",
  "f",
  "g",
  "h",
  "i",
  "j",
  "k",
  "l",
  "m",
  "n",
  "o",
  "p",
  "q",
].flatMap(
  (group) =>
    JSON.parse(
      readFileSync(`data/usage/group-${group}.json`, "utf8"),
    ) as UsageEntry[],
);

describe("Cached publisher usage expansion", () => {
  it("publishes256 independently reviewed exact-sense notes without replacing311 older deep entries", () => {
    expect(additions).toHaveLength(256);
    expect(prior).toHaveLength(311);
    const oldIds = new Set(prior.map((entry) => entry.wordId));
    expect(new Set(additions.map((entry) => entry.wordId)).size).toBe(256);
    for (const entry of additions) {
      const word = words.get(entry.wordId)!;
      expect(word, entry.wordId).toBeDefined();
      expect(oldIds.has(entry.wordId)).toBe(false);
      expect(inspectUsageEntry(entry, word), entry.wordId).toMatchObject({
        status: "ready",
        missing: [],
        legacy: false,
      });
      expect(getUsage(word), entry.wordId).toEqual(entry);
      expect(entry.review!.reviewerId).not.toBe(entry.review!.authorId);
      expect(entry.patterns.length).toBeGreaterThan(0);
      expect(entry.countability).toBeUndefined();
      expect(entry.principalParts).toBeUndefined();
      expect(entry.mistake).toBeUndefined();
    }
  });

  it("keeps existing context sentences and content keys rather than creating an extra duplicate question", () => {
    const contextFiles = [1, 2, 3, 4, 5, 6, 7].flatMap(
      (range) =>
        JSON.parse(
          readFileSync(`data/usage-contexts/range-${range}.json`, "utf8"),
        ) as { wordId: string; en: string; vi: string }[],
    );
    const contexts = new Map(contextFiles.map((row) => [row.wordId, row]));
    for (const entry of additions) {
      const word = words.get(entry.wordId)!;
      const before = contentKey(word, 4);
      expect(entry.example.en).toBe(contexts.get(entry.wordId)!.en);
      expect(entry.example.vi).toBe(contexts.get(entry.wordId)!.vi);
      const study = getStudyContexts(word);
      expect(new Set(study.map((c) => c.en.toLowerCase())).size).toBe(
        study.length,
      );
      if (word.example_type !== "no-cloze")
        expect(
          study.some((c) => c.en === entry.example.en),
          word.id,
        ).toBe(true);
      expect(contentKey(word, 4)).toBe(before);
    }
  });

  it("does not give a personal replacement sense/POS the old source's usage authority", () => {
    for (const entry of additions) {
      const word = words.get(entry.wordId)!;
      expect(
        getUsage({ ...word, meaning_vi: "nghĩa khác chưa đối chiếu" }),
        word.id,
      ).toBeUndefined();
      expect(
        getUsage({ ...word, part_of_speech: "another-POS" }),
        word.id,
      ).toBeUndefined();
    }
  });
});
