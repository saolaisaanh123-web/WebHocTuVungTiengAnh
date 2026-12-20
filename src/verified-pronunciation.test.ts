import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { contentKey, parse } from "./core";
import {
  getVerifiedAmericanPronunciation,
  verifiedAmericanPronunciations,
} from "./verified-pronunciation";

const manifest = JSON.parse(
  readFileSync("data/pronunciation/verified-us.json", "utf8"),
);
const words = parse(readFileSync("public/data/vocabulary.txt", "utf8"));
const byId = new Map(words.map((word) => [word.id, word]));
function canonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  if (value && typeof value === "object")
    return `{${Object.entries(value)
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
      .map(([key, value]) => `${JSON.stringify(key)}:${canonical(value)}`)
      .join(",")}}`;
  return JSON.stringify(value);
}

describe("source-verified American IPA overlay", () => {
  it("requires independent review bound to the exact complete data digest", () => {
    expect(manifest.schemaVersion).toBe(1);
    expect(manifest.review.status).toBe("reviewed");
    expect(manifest.review.reviewerId).toBeTruthy();
    expect(manifest.review.reviewerId).not.toBe(manifest.review.authorId);
    expect(Number.isFinite(Date.parse(manifest.review.reviewedAt))).toBe(true);
    expect(
      createHash("sha256").update(canonical(manifest.entries)).digest("hex"),
    ).toBe(manifest.review.contentSha256);
  });

  it("binds every literal primary NAmE span to its exact existing ID, POS and meaning", () => {
    expect(verifiedAmericanPronunciations.length).toBeGreaterThan(100);
    expect(
      new Set(verifiedAmericanPronunciations.map((row) => row.wordId)).size,
    ).toBe(verifiedAmericanPronunciations.length);
    for (const row of verifiedAmericanPronunciations) {
      const word = byId.get(row.wordId)!;
      expect(word, row.wordId).toBeDefined();
      expect(word.ipa?.trim() || "", row.wordId).toBe("");
      expect(row.headword, row.wordId).toBe(word.word);
      expect(row.partOfSpeech, row.wordId).toBe(word.part_of_speech);
      expect(row.meaningVi, row.wordId).toBe(word.meaning_vi);
      expect(row.source.articlePartOfSpeech).toBe(row.partOfSpeech);
      expect([word.word, word.preferred_us_spelling]).toContain(
        row.source.articleHeadword,
      );
      expect(
        row.source.phonemes.every(
          (p) => p.elementId && p.literal && p.ipa === `/${p.literal}/`,
        ),
      ).toBe(true);
      expect(row.pronunciations).toEqual([
        ...new Set(row.source.phonemes.map((p) => p.ipa)),
      ]);
      expect(getVerifiedAmericanPronunciation(word), row.wordId).toEqual(row);
    }
  });

  it("does not transfer a pronunciation after personal identity, meaning or POS edits", () => {
    const word = byId.get(verifiedAmericanPronunciations[0].wordId)!;
    const changes: Record<string, string>[] = [
      { id: "my-personal-word" },
      { word: "a new word" },
      { meaning_vi: "nghĩa riêng" },
      { part_of_speech: "another-POS" },
    ];
    for (const change of changes)
      expect(
        getVerifiedAmericanPronunciation({ ...word, ...change }),
      ).toBeUndefined();
    expect(
      getVerifiedAmericanPronunciation({ ...word, ipa: "/personal/" }),
    ).toBeUndefined();
  });

  it("does not teach unlabelled connected/reduced variants as isolated equivalents", () => {
    for (const spelling of [
      "and",
      "would",
      "of",
      "to",
      "could",
      "should",
      "him",
      "them",
    ]) {
      const word = words.find((word) => word.word === spelling)!;
      expect(word, spelling).toBeDefined();
      expect(
        verifiedAmericanPronunciations.some((row) => row.wordId === word.id),
      ).toBe(false);
      expect(getVerifiedAmericanPronunciation(word)).toBeUndefined();
    }
  });

  it("preserves all existing IPA, word fields and learning content keys", () => {
    const original = words.filter((word) => word.ipa?.trim());
    expect(original).toHaveLength(372);
    for (const word of original)
      expect(getVerifiedAmericanPronunciation(word)).toBeUndefined();
    for (const row of verifiedAmericanPronunciations) {
      const word = byId.get(row.wordId)!;
      const before = structuredClone(word);
      const versions = [0, 1, 2, 3, 4, 5].map((skill) =>
        contentKey(word, skill),
      );
      getVerifiedAmericanPronunciation(word);
      expect(word).toEqual(before);
      expect(
        [0, 1, 2, 3, 4, 5].map((skill) => contentKey(word, skill)),
      ).toEqual(versions);
    }
  });

  it("treats slash-only malformed IPA as empty so verified pronunciation still applies", () => {
    const sample = verifiedAmericanPronunciations[0];
    const word = { ...byId.get(sample.wordId)!, ipa: "/" };
    expect(getVerifiedAmericanPronunciation(word)?.pronunciations).toEqual(
      sample.pronunciations,
    );
  });
});
