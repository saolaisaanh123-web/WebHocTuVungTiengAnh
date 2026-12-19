import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { answerForms, cloze, parse, type Word } from "./core";

// Freeze the previous implementation as an equivalence oracle. This exercises
// actual matching boundaries/case behavior, rather than reproducing the new
// ASCII-path condition in a test.
function legacyCloze(word: Word): string {
  let text = word.example_en || "";
  for (const answer of answerForms(word).sort((a, b) => b.length - a.length)) {
    const escaped = answer.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    text = text.replace(
      new RegExp("(?<![\\p{L}\\p{N}])" + escaped + "(?![\\p{L}\\p{N}])", "giu"),
      "________",
    );
  }
  return text;
}
function word(headword: string, text: string, extra: Partial<Word> = {}): Word {
  return {
    id: "cloze-equivalence-personal",
    word: headword,
    meaning_vi: "nghĩa",
    example_en: text,
    example_vi: "câu",
    ...extra,
  };
}

const corpusWords = parse(readFileSync("public/data/vocabulary.txt", "utf8"));
const SLICE_COUNT = 4;
const SLICE_SIZE = Math.ceil(corpusWords.length / SLICE_COUNT);

describe("cloze performance without changing answer behavior", () => {
  it.each([0, 1, 2, 3])(
    "matches the previous output for corpus slice %i/4 (all 5,622 records covered)",
    (sliceIndex) => {
      const start = sliceIndex * SLICE_SIZE;
      const slice = corpusWords.slice(start, start + SLICE_SIZE);
      expect(slice.length).toBeGreaterThan(0);
      for (const entry of slice)
        expect(cloze(entry), entry.id).toBe(legacyCloze(entry));
    },
    20_000,
  );

  it("avoids Unicode-property (giu) RegExp compilations on wholly ASCII corpus records", () => {
    const asciiSample = corpusWords
      .filter(
        (w) =>
          !/[^\x00-\x7f]/.test(
            `${w.word}${w.example_en}${w.accepted_answers || ""}`,
          ),
      )
      .slice(0, 250);
    const OrigRegExp = globalThis.RegExp;
    let fastGiuCount = 0;
    let legacyGiuCount = 0;
    let active: "fast" | "legacy" = "fast";
    const CountingRegExp = new Proxy(OrigRegExp, {
      construct(target, args, newTarget) {
        if (String(args[1] || "").includes("u")) {
          if (active === "fast") fastGiuCount++;
          else legacyGiuCount++;
        }
        return Reflect.construct(target, args, newTarget);
      },
    });
    globalThis.RegExp = CountingRegExp;
    try {
      active = "fast";
      for (const entry of asciiSample) cloze(entry);
      active = "legacy";
      for (const entry of asciiSample) legacyCloze(entry);
    } finally {
      globalThis.RegExp = OrigRegExp;
    }
    expect(fastGiuCount).toBe(0);
    expect(legacyGiuCount).toBeGreaterThanOrEqual(asciiSample.length);
  });

  it("preserves ASCII whole-word, longest-form, punctuation and case matching", () => {
    const words = [
      word("in", "IN, input, thin, in2, 2in, in_in, in."),
      word("C++", "I use C++, c++17 and C++ today."),
      word("don't", "Don't say don't.", { accepted_answers: "do not" }),
      word("go", "We GO, go home, and go!", {
        accepted_answers: "go home|GO",
        case_sensitive: "true",
      }),
      word("a.b", "a.b is an example, but aab is different."),
      word("practice", "We practice and practise today.", {
        spelling_variants: "practise",
      }),
      word("", ""),
    ];
    for (const entry of words) expect(cloze(entry)).toBe(legacyCloze(entry));
    expect(cloze(words[0])).toBe(
      "________, input, thin, in2, 2in, _________________, ________.",
    );
  });

  it("retains Unicode letters/numbers, special case folds, and non-ASCII alternatives", () => {
    const words = [
      word("x", "x, éx, xé, αx, xα, 𝟘x, x٣, and x."),
      word("K", "K K k, and Kelvin."),
      word("s", "s ſ S and ſame."),
      word("café", "We found a café; CAFÉ is open."),
      word("go", "We go today.", { accepted_answers: "gó" }),
      word("practice", "We practice today.", { spelling_variants: "práctice" }),
      word("name", "Somebody’s name is on the list."),
      word("in", "It's in—inside, or ‘in’ outside."),
    ];
    for (const entry of words) expect(cloze(entry)).toBe(legacyCloze(entry));
    expect(cloze(words[0])).toBe(
      "________, éx, xé, αx, xα, 𝟘x, x٣, and ________.",
    );
    expect(cloze(words[1])).toBe("________ ________ ________, and Kelvin.");
  });
});
