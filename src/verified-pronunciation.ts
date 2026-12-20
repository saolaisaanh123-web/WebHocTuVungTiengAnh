import { formatDisplayIpa, type Word } from "./core";

export type VerifiedAmericanPronunciation = {
  wordId: string;
  headword: string;
  partOfSpeech: string;
  meaningVi: string;
  pronunciations: string[];
  source: {
    url: string;
    title: string;
    checkedAt: string;
    sha256: string;
    status: number;
    articleHeadword: string;
    articlePartOfSpeech: string;
    senseId: string;
    phonemes: { elementId: string; literal: string; ipa: string }[];
  };
};
type PronunciationData = {
  schemaVersion: number;
  review: {
    status: string;
    authorId: string;
    reviewerId?: string;
    reviewedAt?: string;
    contentSha256: string;
  };
  entries: VerifiedAmericanPronunciation[];
};
const files = import.meta.glob<PronunciationData>(
  "../data/pronunciation/verified-us.json",
  { eager: true, import: "default" },
);
const data = Object.values(files)[0];
const reviewed =
  data?.schemaVersion === 1 &&
  data.review?.status === "reviewed" &&
  !!data.review.authorId?.trim() &&
  !!data.review.reviewerId?.trim() &&
  data.review.authorId !== data.review.reviewerId &&
  Number.isFinite(Date.parse(data.review.reviewedAt || "")) &&
  /^[a-f0-9]{64}$/.test(data.review.contentSha256 || "");
export const verifiedAmericanPronunciations = data?.entries || [];
const byId = new Map(
  verifiedAmericanPronunciations.map((row) => [row.wordId, row]),
);
const nonempty = (value: unknown): value is string =>
  typeof value === "string" && value.trim().length > 0;

/** Literal publisher IPA for this exact meaning/POS; no generated phonetics,
 * no claim that browser TTS speaks the same transcription, and no mutation of
 * TXT/content keys/learner data. Existing or personally supplied IPA wins. */
export function getVerifiedAmericanPronunciation(
  word: Word,
): VerifiedAmericanPronunciation | undefined {
  if (!reviewed || formatDisplayIpa(word.ipa)) return undefined;
  const row = byId.get(word.id);
  if (
    !row ||
    row.headword !== word.word ||
    row.partOfSpeech !== (word.part_of_speech || "") ||
    row.meaningVi !== word.meaning_vi
  )
    return undefined;
  const source = row.source;
  if (
    !source ||
    source.status !== 200 ||
    !/^https:\/\/www\.oxfordlearnersdictionaries\.com\/definition\/american_english\/[^?#]+$/.test(
      source.url,
    ) ||
    !/Oxford Advanced American Dictionary/.test(source.title) ||
    !Number.isFinite(Date.parse(source.checkedAt)) ||
    !/^[a-f0-9]{64}$/.test(source.sha256) ||
    ![word.word, word.preferred_us_spelling].includes(source.articleHeadword) ||
    source.articlePartOfSpeech !== row.partOfSpeech ||
    !nonempty(source.senseId) ||
    !Array.isArray(row.pronunciations) ||
    !row.pronunciations.length ||
    !row.pronunciations.every((ipa) => /^\/[^\r\n/]+\/$/.test(ipa)) ||
    !Array.isArray(source.phonemes) ||
    !source.phonemes.length ||
    !source.phonemes.every(
      (phoneme) =>
        nonempty(phoneme.elementId) &&
        nonempty(phoneme.literal) &&
        phoneme.ipa === `/${phoneme.literal}/`,
    ) ||
    row.pronunciations.join("\n") !==
      [...new Set(source.phonemes.map((phoneme) => phoneme.ipa))].join("\n")
  )
    return undefined;
  return row;
}
