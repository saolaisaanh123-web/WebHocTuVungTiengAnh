import type { Word } from "./core";

type ExampleSpellingSource = {
  id: string;
  url: string;
  title: string;
  checkedAt: string;
  sha256: string;
  status: number;
  sourceCheck: "historical-receipt-only" | "cached-body-hash-matched";
  scope: string;
};
export type AmericanExample = {
  wordId: string;
  headword: string;
  partOfSpeech: string;
  meaningVi: string;
  originalEn: string;
  originalVi: string;
  americanEn: string;
  vi: string;
  changes: { from: string; to: string; sourceIds: string[] }[];
  note: string;
};
type ExampleData = {
  schemaVersion: number;
  review: {
    status: string;
    authorId: string;
    reviewerId?: string;
    reviewedAt?: string;
    contentSha256: string;
  };
  entries: AmericanExample[];
  sources: ExampleSpellingSource[];
};
const files = import.meta.glob<ExampleData>(
  "../data/authoring/american-example-notes-2026-11-01.json",
  { eager: true, import: "default" },
);
const data = Object.values(files)[0];
export const americanExampleEntries = data?.entries || [];
const byId = new Map(
  americanExampleEntries.map((entry) => [entry.wordId, entry]),
);
const sources = new Map(
  (data?.sources || []).map((source) => [source.id, source]),
);
const reviewed =
  data?.schemaVersion === 1 &&
  data.review?.status === "reviewed" &&
  !!data.review.authorId?.trim() &&
  !!data.review.reviewerId?.trim() &&
  data.review.authorId !== data.review.reviewerId &&
  Number.isFinite(Date.parse(data.review.reviewedAt || "")) &&
  /^[a-f0-9]{64}$/.test(data.review.contentSha256 || "");

/** An authored American spelling version beside the unchanged valid UK
 * example. Strict identity+original-example binding prevents a personal edit
 * inheriting old advice. Never feeds answer forms, cloze, TTS, or SRS. */
export function getAmericanExample(
  word: Word,
): (AmericanExample & { sources: ExampleSpellingSource[] }) | undefined {
  if (!reviewed) return undefined;
  const entry = byId.get(word.id);
  if (
    !entry ||
    entry.headword !== word.word ||
    entry.partOfSpeech !== (word.part_of_speech || "") ||
    entry.meaningVi !== word.meaning_vi ||
    entry.originalEn !== word.example_en ||
    entry.originalVi !== word.example_vi ||
    !entry.americanEn.trim() ||
    entry.americanEn === entry.originalEn ||
    !entry.vi.trim() ||
    !entry.changes.length
  )
    return undefined;
  const sourceIds = [
    ...new Set(entry.changes.flatMap((change) => change.sourceIds)),
  ];
  const referenced = sourceIds.map((id) => sources.get(id));
  if (
    !sourceIds.length ||
    referenced.some(
      (source) =>
        !source ||
        source.status !== 200 ||
        !/^https:\/\/www\.oxfordlearnersdictionaries\.com\/definition\/(?:english|american_english)\/[^?#]+$/.test(
          source.url,
        ) ||
        !Number.isFinite(Date.parse(source.checkedAt)) ||
        !/^[a-f0-9]{64}$/.test(source.sha256) ||
        !["historical-receipt-only", "cached-body-hash-matched"].includes(
          source.sourceCheck,
        ),
    )
  )
    return undefined;
  return { ...entry, sources: referenced as ExampleSpellingSource[] };
}
