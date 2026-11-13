import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { canPractice, parse, type Entry, type Word } from "./core";
import {
  matchingWritingWords,
  writingWordOptions,
  writingWordPage,
  WRITING_PICKER_PAGE_SIZE,
} from "./writing-word-picker";

const words = parse(readFileSync("public/data/vocabulary.txt", "utf8"));
const entries: Entry[] = words.map((word) => ({
  word,
  origin: "default",
  archived: false,
}));
const options = writingWordOptions(entries, "en-US");

describe("writing target selection by exact existing sense", () => {
  it("makes every eligible existing ID reachable by bounded pages without changing vocabulary", () => {
    const before = structuredClone(entries);
    expect(options.map((option) => option.id)).toEqual(
      entries
        .filter((entry) => canPractice(entry.word, 5))
        .map((entry) => entry.word.id),
    );
    const reached: string[] = [];
    const first = writingWordPage(options, 1, options.at(-1));
    expect(first.pinned?.id).toBe(options.at(-1)?.id);
    for (let page = 1; page <= first.pages; page++) {
      const result = writingWordPage(options, page, options.at(-1));
      expect(result.visible.length).toBeLessThanOrEqual(
        WRITING_PICKER_PAGE_SIZE,
      );
      expect(result.visible.some((item) => item.id === result.pinned?.id)).toBe(
        false,
      );
      reached.push(...result.visible.map((option) => option.id));
    }
    expect(reached).toEqual(options.map((option) => option.id));
    expect(entries).toEqual(before);
  });

  it("distinguishes same-headword meanings/POS and supports Vietnamese accents and explicit US spellings", () => {
    const run = matchingWritingWords(options, "run");
    const exactRun = run.filter((option) => option.headwords.includes("run"));
    expect(exactRun.length).toBeGreaterThanOrEqual(5);
    expect(new Set(exactRun.map((option) => option.label)).size).toBe(
      exactRun.length,
    );
    expect(run.slice(0, exactRun.length)).toEqual(exactRun);
    const manage = options.find(
      (option) => option.id === "run-verb-manage-01",
    )!;
    expect(manage.label).toContain("Động từ · verb");
    expect(manage.label).toContain("điều hành");
    expect(matchingWritingWords(options, "điều hành")).toContain(manage);
    expect(matchingWritingWords(options, "dieu hanh")).toContain(manage);
    const british = entries.find(
      (entry) =>
        entry.word.preferred_us_spelling &&
        entry.word.word !== entry.word.preferred_us_spelling,
    )!;
    const us = options.find((option) => option.id === british.word.id)!;
    expect(
      us.label.startsWith(british.word.preferred_us_spelling + " — "),
    ).toBe(true);
    expect(matchingWritingWords(options, british.word.word)).toContain(us);
    expect(
      matchingWritingWords(options, british.word.preferred_us_spelling),
    ).toContain(us);
  });

  it("keeps the chosen ID pinned through an unrelated or empty search without substituting the first match", () => {
    const selected = options.find(
      (option) => option.id === "run-verb-manage-01",
    )!;
    const matches = matchingWritingWords(options, "quả táo");
    const result = writingWordPage(matches, 99, selected);
    expect(result.pinned).toBe(selected);
    expect(result.page).toBe(result.pages);
    const empty = writingWordPage([], 99, selected);
    expect(empty.visible).toEqual([]);
    expect(empty.pinned).toBe(selected);
    expect(empty.page).toBe(1);
  });

  it("does not expose archived or ineligible words as new writing choices or infer missing POS", () => {
    const word: Word = {
      ...words[0],
      id: "personal",
      part_of_speech: "",
      word: "Personal",
    };
    const personal = { word, archived: false, origin: "personal" };
    const result = writingWordOptions(
      [
        personal,
        { ...personal, word: { ...word, id: "archived" }, archived: true },
        {
          ...personal,
          word: { ...word, id: "lookup", learning_status: "lookup" },
        },
      ],
      "en-US",
    );
    expect(result.map((option) => option.id)).toEqual(["personal"]);
    expect(result[0].label).toContain("Chưa khai báo từ loại");
  });
});
