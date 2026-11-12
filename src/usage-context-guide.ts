import { answerForms, canPractice, type Word } from "./core";
import { getUsage, getContextIllustration } from "./usage";

export type GuideSegment = { text: string; focus: boolean };
/** Highlight only declared forms on full word boundaries; never invent forms,
 * change the sentence, or turn a synonym into an accepted answer. */
export function guideSegments(word: Word, sentence: string): GuideSegment[] {
  const forms = [...new Set(answerForms(word).filter(Boolean))].sort(
    (a, b) => b.length - a.length,
  );
  if (!forms.length) return [{ text: sentence, focus: false }];
  const ascii =
    !/[^\x00-\x7f]/.test(sentence) &&
    forms.every((form) => !/[^\x00-\x7f]/.test(form));
  const boundary = ascii ? "a-z0-9" : "\\p{L}\\p{N}";
  const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const expression = new RegExp(
    `(?<![${boundary}])(?:${forms.map(escape).join("|")})(?![${boundary}])`,
    (word.case_sensitive === "true" ? "g" : "gi") + (ascii ? "" : "u"),
  );
  const segments: GuideSegment[] = [];
  let from = 0;
  for (const match of sentence.matchAll(expression)) {
    if (match.index! > from)
      segments.push({ text: sentence.slice(from, match.index), focus: false });
    segments.push({ text: match[0], focus: true });
    from = match.index! + match[0].length;
  }
  if (from < sentence.length)
    segments.push({ text: sentence.slice(from), focus: false });
  return segments.length ? segments : [{ text: sentence, focus: false }];
}

/** A reading guide built from existing reviewed content, not a newly asserted
 * grammar rule. Preserve the identity gate and distinguish lexical evidence
 * from separately attested word-specific usage. No TXT/history/SRS mutation. */
export function getUsageContextGuide(word: Word, originalReviewed = false) {
  const usage = getContextIllustration(word) || getUsage(word);
  if (
    !usage ||
    !canPractice(word, 0) ||
    !word.example_en?.trim() ||
    !word.example_vi?.trim()
  )
    return undefined;
  return {
    wordId: word.id,
    originalReviewed,
    meaning: word.meaning_vi,
    partOfSpeech: word.part_of_speech,
    contextualOnly: usage.patterns.some(
      (p) => p.origin === "authored-illustration",
    ),
    patterns: usage.patterns,
    situations: [
      {
        id: `original:${word.id}`,
        en: word.example_en,
        vi: word.example_vi,
        segments: guideSegments(word, word.example_en),
      },
      {
        id: usage.example.id,
        en: usage.example.en,
        vi: usage.example.vi,
        segments: guideSegments(word, usage.example.en),
      },
    ],
    sources: usage.sources,
  };
}

/** Explicit headword aliases only. Accepted answers can be inflections and must
 * never cause unrelated lemmas to be presented as the same dictionary word. */
export function sameGuideHeadword(left: Word, right: Word): boolean {
  const exact =
    left.case_sensitive === "true" || right.case_sensitive === "true";
  const names = (word: Word) =>
    [word.word, word.preferred_us_spelling || ""]
      .filter(Boolean)
      .map((name) =>
        exact
          ? name.normalize("NFC").trim()
          : name.normalize("NFC").trim().toLowerCase(),
      );
  const own = new Set(names(left));
  return names(right).some((name) => own.has(name));
}
