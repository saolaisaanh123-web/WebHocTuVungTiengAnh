import { describe, expect, it } from "vitest";
import { empty, type State } from "./core";
import { advanceLearningView } from "./learning-view";

function fixture(): State {
  const state = empty();
  state.entries.word = {
    origin: "personal",
    archived: false,
    word: {
      id: "word",
      word: "apple",
      meaning_vi: "quả táo",
      example_en: "I ate an apple.",
      example_vi: "Tôi ăn một quả táo.",
    },
    reports: ["a note"],
  };
  state.history = [
    {
      id: "result",
      wordId: "word",
      time: 1,
      skill: 1,
      answer: "apple",
      correct: true,
      hint: false,
      method: "rule",
      elapsed: 1,
      session: "one",
      review: "one",
      gap: 0,
      first: true,
    },
  ];
  return state;
}
describe("stable learning read model", () => {
  it("keeps draft-only IndexedDB copies from invalidating corpus/history views without replacing the current draft", () => {
    const before = fixture(),
      after = structuredClone(before);
    after.session = {
      id: "s",
      index: 0,
      count: 1,
      started: 1,
      scheduled: true,
      queue: [{ id: "word", skill: 1, review: "r" }],
      draft: { key: "s:0", answer: "unfinished", hint: false, revealed: false },
    };
    const result = advanceLearningView(
      advanceLearningView(undefined, before),
      after,
    ).view;
    expect(result.entries).toBe(before.entries);
    expect(result.history).toBe(before.history);
    expect(result.schedules).toBe(before.schedules);
    expect(result.session).toBe(after.session);
    expect(result).toEqual(after);
    expect(after.entries).not.toBe(before.entries);
  });
  it("never hides same-ID corrections, metadata edits, nested snapshots or new exposure/evidence", () => {
    const before = fixture();
    for (const edit of [
      (s: State) => {
        s.entries.word.word.meaning_vi = "nghĩa khác";
      },
      (s: State) => {
        s.entries.word.archived = true;
      },
      (s: State) => {
        s.entries.word.reports!.push("new note");
      },
      (s: State) => {
        s.history[0].answer = "pear";
      },
      (s: State) => {
        s.history[0].correct = false;
      },
      (s: State) => {
        s.exposureEvents = [{ id: "new", wordId: "word", time: 2 }];
      },
      (s: State) => {
        s.schedules["word:1"] = { due: 3, last: 2, step: 1 };
      },
    ]) {
      const current = structuredClone(before);
      edit(current);
      expect(
        advanceLearningView(advanceLearningView(undefined, before), current)
          .view,
      ).toEqual(current);
    }
  });
  it("compares consecutive storage snapshots without rescanning a retained older corpus copy", () => {
    const first = fixture();
    let reads = 0;
    first.entries.word.word = new Proxy(first.entries.word.word, {
      get(target, key, receiver) {
        reads++;
        return Reflect.get(target, key, receiver);
      },
    });
    // IndexedDB's first hydrate has equivalent words with new identities.
    const hydrated = fixture();
    const initial = advanceLearningView(undefined, first);
    const saved = advanceLearningView(initial, hydrated);
    expect(saved.view.entries).toBe(first.entries);
    expect(reads).toBeGreaterThan(0);
    reads = 0;
    // Later reads reuse the vocabulary cache while recreating metadata.
    const nextRead = {
      ...hydrated,
      entries: {
        word: { ...hydrated.entries.word, reports: ["a note"] },
      },
    };
    const again = advanceLearningView(saved, nextRead);
    expect(again.view.entries).toBe(first.entries);
    expect(reads).toBe(0);
    expect(again.source).toBe(nextRead);
    const corrected = {
      ...nextRead,
      entries: {
        word: {
          ...nextRead.entries.word,
          word: { ...nextRead.entries.word.word, meaning_vi: "nghĩa mới" },
        },
      },
    };
    const afterCorrection = advanceLearningView(again, corrected);
    expect(afterCorrection.view.entries).toBe(corrected.entries);
    expect(afterCorrection.view.entries.word.word.meaning_vi).toBe("nghĩa mới");
    expect(advanceLearningView(afterCorrection, corrected)).toBe(
      afterCorrection,
    );
  });
});
