import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { canPractice, cloze, contentKey, empty, merge, parse } from "./core";
import {
  attachStudyContexts,
  getUsage,
  getStudyContexts,
  inspectUsageEntry,
  usageCoverage,
  usageEntries,
  type UsageEntry,
} from "./usage";

const txt = readFileSync("public/data/vocabulary.txt");
const words = parse(txt.toString("utf8"));
const byId = new Map(words.map((word) => [word.id, word]));
const newEntries = usageEntries.filter((entry) =>
  entry.example.id.startsWith("context-2:"),
);
const deepEntries = usageEntries.filter(
  (entry) => entry.review && !entry.example.id.startsWith("context-2:"),
);
const preservedDeepIds = new Set(
  ["o", "p", "q"].flatMap((group) =>
    JSON.parse(readFileSync(`data/usage/group-${group}.json`, "utf8")).map(
      (entry: UsageEntry) => entry.wordId,
    ),
  ),
);
const authorKeys = [
  "wordId",
  "en",
  "vi",
  "phrase",
  "phraseExplanation",
  "note",
  "sourceId",
  "authorId",
];
const rows: Record<string, string>[] = readdirSync("data/usage-contexts")
  .filter((name) => /^range-.*\.json$/.test(name))
  .flatMap((name) =>
    JSON.parse(readFileSync(`data/usage-contexts/${name}`, "utf8")),
  );

describe("Whole selected-sense contextual coverage", () => {
  it("covers every existing selected ID/POS/meaning without replacing the 203 deeper supplements", () => {
    expect(words).toHaveLength(5622);
    expect(newEntries).toHaveLength(5419);
    expect(deepEntries).toHaveLength(364);
    expect(rows).toHaveLength(5419);
    expect(usageEntries).toHaveLength(5986);
    expect(new Set(usageEntries.map((entry) => entry.wordId)).size).toBe(5622);
    expect(usageCoverage(words)).toMatchObject({
      total: 5622,
      ready: 5622,
      missing: 0,
      incomplete: 0,
      mismatch: 0,
    });
    expect(
      createHash("sha256").update(txt.subarray(0, 8916954)).digest("hex"),
    ).toBe("bfedc90307e912b5dd19f2620f92a45e0704b67054ef7a1070273fe2464209bb");
    // This validates readiness and exact sense bindings across the entire corpus.
  }, 20_000);

  it("adds independently reviewed deep notes without discarding existing contexts or changing current senses", () => {
    for (const entry of deepEntries.filter((entry) =>
      preservedDeepIds.has(entry.wordId),
    )) {
      const word = byId.get(entry.wordId)!;
      expect(inspectUsageEntry(entry, word).status, entry.wordId).toBe("ready");
      expect(getUsage(word), entry.wordId).toBe(entry);
      expect(entry.review!.reviewerId).not.toBe(entry.review!.authorId);
      expect(cloze({ ...word, example_en: entry.example.en })).not.toBe(
        entry.example.en,
      );
      expect(
        getUsage({ ...word, meaning_vi: "một nghĩa khác" }),
      ).toBeUndefined();
      const contexts = getStudyContexts(word);
      expect(
        contexts.map((c) => c.id),
        word.id,
      ).toContain(entry.example.id);
      expect(
        contexts.some((c) => c.id.startsWith("context-2:")),
        word.id,
      ).toBe(true);
      expect(new Set(contexts.map((c) => c.en.toLowerCase())).size).toBe(
        contexts.length,
      );
      const state = merge(empty(), [word], "default");
      const task = { id: word.id, skill: 4, review: "new-context-cycle" };
      expect(attachStudyContexts(state, [task])[0].context).toBeUndefined();
      for (const previousContext of [undefined, ...contexts]) {
        state.history = [
          {
            id: "last",
            wordId: word.id,
            time: 100,
            skill: 4,
            answer: word.word,
            correct: true,
            hint: false,
            method: "rule",
            elapsed: 1,
            session: "last",
            review: "last",
            gap: 0,
            first: true,
            contentVersion: contentKey(word, 4),
            ...(previousContext ? { context: previousContext } : {}),
          },
        ];
        const next = attachStudyContexts(state, [task])[0];
        const i = previousContext
          ? contexts.findIndex((c) => c.id === previousContext.id)
          : -1;
        expect(next.context).toEqual(contexts[i + 1]);
        expect(attachStudyContexts(state, [next])).toEqual([next]);
      }
    }
  });

  it("binds the actual reviewed original sentence, translation and phrase to a different reviewer", () => {
    for (const row of rows) {
      const authored = Object.fromEntries(
        authorKeys
          .filter((key) => key in row)
          .sort()
          .map((key) => [key, row[key]]),
      );
      expect(
        createHash("sha256").update(JSON.stringify(authored)).digest("hex"),
        row.wordId,
      ).toBe(row.contentSha256);
      expect(row.reviewerId, row.wordId).not.toBe(row.authorId);
      expect(Number.isFinite(Date.parse(row.reviewedAt)), row.wordId).toBe(
        true,
      );
      expect(row.en.toLowerCase(), row.wordId).toContain(
        row.phrase.toLowerCase(),
      );
    }
    expect(new Set(rows.map((row) => row.en.toLowerCase())).size).toBe(
      rows.length,
    );
  });

  it("keeps lexical evidence distinct from authored illustrations and cannot inherit publisher grammar authority", () => {
    for (const entry of newEntries) {
      const word = byId.get(entry.wordId)!;
      expect(inspectUsageEntry(entry, word).status, entry.wordId).toBe("ready");
      expect(getUsage(word)).toBeDefined();
      expect(entry.example.origin).toBe("authored");
      expect(entry.example.translationOrigin).toBe("authored");
      expect(entry.example.en).not.toBe(word.example_en);
      if (word.example_type === "no-cloze") {
        expect(canPractice({ ...word, example_en: entry.example.en }, 4)).toBe(
          false,
        );
      } else {
        expect(cloze({ ...word, example_en: entry.example.en })).not.toBe(
          entry.example.en,
        );
      }
      expect(
        entry.patterns.every(
          (pattern) => pattern.origin === "authored-illustration",
        ),
      ).toBe(true);
      expect(
        entry.sources.every(
          (source) => source.scope === "lexical-meaning-only",
        ),
      ).toBe(true);
      expect(
        entry.sources.every(
          (source) =>
            source.identity?.headword === word.word &&
            source.identity?.partOfSpeech === word.part_of_speech,
        ),
      ).toBe(true);
      expect(entry.mistake).toBeUndefined();
      expect(entry.countability).toBeUndefined();
      expect(entry.principalParts).toBeUndefined();
      expect(
        getUsage({ ...word, meaning_vi: "nghĩa cá nhân khác" }),
      ).toBeUndefined();
    }
  });

  it("rejects a missing/self review, stale source identity and an unattested countability rule", () => {
    const entry = newEntries.find(
      (candidate) =>
        !deepEntries.some((deep) => deep.wordId === candidate.wordId),
    )!;
    expect(entry).toBeDefined();
    if (!entry) return;
    const word = byId.get(entry.wordId)!;
    const inspect = (change: Partial<UsageEntry>) =>
      inspectUsageEntry({ ...entry, ...change }, word);
    expect(inspect({ review: undefined }).status).toBe("reference");
    expect(
      inspect({
        review: { ...entry.review!, reviewerId: entry.review!.authorId },
      }).missing,
    ).toContain("review");
    expect(
      inspect({
        sources: entry.sources.map((source) => ({
          ...source,
          identity: { ...source.identity!, headword: "other" },
        })),
      }).missing,
    ).toContain("sources");
    expect(
      inspect({ countability: "an invented universal rule" }).missing,
    ).toContain("countability");
    expect(
      inspect({
        patterns: [
          { form: "invented grammar restriction", explanation: "unsupported" },
        ],
      }).missing,
    ).toContain("patterns");
  });

  it("does not change saved questions, original content versions, schedules or history just by loading new reference data", () => {
    const state = merge(empty(), words.slice(0, 15), "default");
    const word = words[0];
    const task = {
      id: word.id,
      skill: 4,
      review: "already-saved",
      context: {
        id: "frozen",
        en: word.example_en,
        vi: word.example_vi,
        targetVersion: contentKey(word, 4),
      },
    };
    const before = structuredClone(state);
    expect(attachStudyContexts(state, [task])).toEqual([task]);
    expect(state).toEqual(before);
  });
});
