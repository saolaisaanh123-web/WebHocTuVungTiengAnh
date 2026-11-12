import { describe, expect, it } from "vitest";
import { prepareVocabularyLookup } from "./vocabulary-search";
import type { Word } from "./core";
const words: Word[] = ["apple", "pear", "grape"].map((word) => ({
  id: word,
  word,
  meaning_vi: word,
  example_en: `An ${word}.`,
  example_vi: word,
}));
describe("cooperative vocabulary search preparation", () => {
  it("does not scan synchronously and only publishes a complete ordered index after yielding", () => {
    const jobs: (() => void)[] = [],
      published: ReadonlyMap<string, string>[] = [],
      read: string[] = [];
    let time = 0;
    prepareVocabularyLookup(words, (index) => published.push(index), {
      schedule: (work) => {
        jobs.push(work);
        return () => {};
      },
      now: () => time++,
      budgetMs: 1,
      text: (word) => {
        read.push(word.id);
        return word.meaning_vi;
      },
    });
    expect(read).toEqual([]);
    expect(published).toEqual([]);
    jobs.shift()!();
    expect(read).toEqual(["apple"]);
    expect(published).toEqual([]);
    while (jobs.length) jobs.shift()!();
    expect([...published[0]]).toEqual(
      words.map((word) => [word.id, word.meaning_vi]),
    );
    expect(published).toHaveLength(1);
  });
  it("never publishes canceled/stale corpus work", () => {
    const jobs: (() => void)[] = [],
      published: unknown[] = [];
    const stop = prepareVocabularyLookup(
      words,
      (index) => published.push(index),
      {
        schedule: (work) => {
          jobs.push(work);
          return () => {};
        },
        now: () => 0,
        text: (word) => word.word,
      },
    );
    stop();
    while (jobs.length) jobs.shift()!();
    expect(published).toEqual([]);
  });

  it("discards a partially prepared old sense and publishes only the complete replacement corpus", () => {
    const oldJobs: (() => void)[] = [],
      nextJobs: (() => void)[] = [],
      published: ReadonlyMap<string, string>[] = [];
    let ticks = 0;
    const stop = prepareVocabularyLookup(
      words,
      (index) => published.push(index),
      {
        schedule: (work) => {
          oldJobs.push(work);
          return () => {};
        },
        now: () => ticks++,
        budgetMs: 1,
        text: (word) => word.meaning_vi,
      },
    );
    oldJobs.shift()!();
    expect(published).toEqual([]);
    stop();
    const replacement = words.slice(0, 2).map((word) => ({
      ...word,
      meaning_vi: `nghĩa mới: ${word.word}`,
    }));
    prepareVocabularyLookup(replacement, (index) => published.push(index), {
      schedule: (work) => {
        nextJobs.push(work);
        return () => {};
      },
      now: () => ticks++,
      budgetMs: 1,
      text: (word) => word.meaning_vi,
    });
    while (oldJobs.length) oldJobs.shift()!();
    expect(published).toEqual([]);
    while (nextJobs.length) nextJobs.shift()!();
    expect(published).toHaveLength(1);
    expect([...published[0]]).toEqual([
      ["apple", "nghĩa mới: apple"],
      ["pear", "nghĩa mới: pear"],
    ]);
    expect(published[0].has("grape")).toBe(false);
  });
});
