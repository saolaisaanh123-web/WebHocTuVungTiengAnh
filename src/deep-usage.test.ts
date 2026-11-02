import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parse } from "./core";
import { getUsage, inspectUsageEntry, type UsageEntry } from "./usage";

const words = new Map(
  parse(readFileSync("public/data/vocabulary.txt", "utf8")).map((word) => [
    word.id,
    word,
  ]),
);
const entries: UsageEntry[] = ["o", "p", "q"].flatMap((group) =>
  JSON.parse(readFileSync(`data/usage/group-${group}.json`, "utf8")),
);

describe("Additional source-reviewed usage depth", () => {
  it("makes every new exact-sense supplement ready and preferred over a lexical-only illustration", () => {
    expect(entries).toHaveLength(108);
    expect(new Set(entries.map((entry) => entry.wordId)).size).toBe(108);
    expect(entries.filter((entry) => entry.countability)).toHaveLength(41);
    expect(entries.filter((entry) => entry.principalParts)).toHaveLength(11);
    for (const entry of entries) {
      const word = words.get(entry.wordId)!;
      expect(word, entry.wordId).toBeDefined();
      expect(inspectUsageEntry(entry, word), entry.wordId).toMatchObject({
        status: "ready",
        missing: [],
        legacy: false,
      });
      expect(getUsage(word)?.example.id, entry.wordId).toBe(entry.example.id);
    }
  });

  it("cannot attach countability or forms to a personal replacement sense or part of speech", () => {
    for (const entry of entries.filter(
      (item) => item.countability || item.principalParts,
    )) {
      const word = words.get(entry.wordId)!;
      expect(
        getUsage({ ...word, meaning_vi: "nghĩa cá nhân đã đổi" }),
        entry.wordId,
      ).toBeUndefined();
      expect(
        getUsage({ ...word, part_of_speech: "other" }),
        entry.wordId,
      ).toBeUndefined();
    }
  });

  it("keeps lexical cross-references distinct from unverified grammar and incomplete literal form tables", () => {
    for (const headword of ["software", "energy", "electricity"]) {
      const entry = entries.find((row) => row.headword === headword)!;
      expect(entry.countability).toBeUndefined();
      expect(entry.principalParts).toBeUndefined();
      expect(entry.sources[0].scope).toContain("primary article is");
    }
    for (const headword of ["like", "click", "sack"]) {
      const entry = entries.find((row) => row.headword === headword)!;
      expect(entry.principalParts?.past).toBeTruthy();
      // Those cached Oxford tables name the past simple, not a separate
      // participle cell. Do not label a regular derivation a literal receipt.
      expect(entry.principalParts?.pastParticiple).toBeUndefined();
    }
    const lie = entries.find((row) => row.wordId === "lie-horizontal-01")!;
    expect(lie.principalParts).toMatchObject({
      past: "lay",
      pastParticiple: "lain",
      ing: "lying",
    });
  });
});
