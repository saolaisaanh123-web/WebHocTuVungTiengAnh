import { canPractice, type Entry } from "./core";
import { preferredHeadword } from "./american-english";
import { formatPartOfSpeech } from "./part-of-speech";
import { normalizeVocabularyLookup } from "./usage";

export const WRITING_PICKER_PAGE_SIZE = 60;
export type WritingWordOption = {
  id: string;
  label: string;
  search: string;
  headwords: string[];
};

/** The picker describes an existing sense; it never combines homographs or
 * guesses a word class. Keep the source ID and input order intact. */
export function writingWordOptions(
  entries: readonly Entry[],
  voice: string,
): WritingWordOption[] {
  return entries
    .filter((entry) => !entry.archived && canPractice(entry.word, 5))
    .map(({ word }) => {
      const part = formatPartOfSpeech(word.part_of_speech);
      const label = `${preferredHeadword(word, voice)} — ${part} — ${word.meaning_vi}`;
      const headwords = [
        word.word,
        word.preferred_us_spelling || "",
        ...(word.spelling_variants || "").split("|"),
      ]
        .map(normalizeVocabularyLookup)
        .filter(Boolean);
      return {
        id: word.id,
        label,
        headwords,
        search: normalizeVocabularyLookup([label, ...headwords].join(" ")),
      };
    });
}

export function matchingWritingWords(
  options: readonly WritingWordOption[],
  query: string,
): readonly WritingWordOption[] {
  const normalized = normalizeVocabularyLookup(query);
  if (!normalized) return options;
  const terms = normalized.split(" ");
  const exact: WritingWordOption[] = [],
    other: WritingWordOption[] = [];
  for (const option of options) {
    if (!terms.every((term) => option.search.includes(term))) continue;
    (option.headwords.includes(normalized) ? exact : other).push(option);
  }
  return [...exact, ...other];
}

/** Pin the learner's current word without silently changing it when a query
 * or page hides that word. All other options are reached by search or pages. */
export function writingWordPage(
  matches: readonly WritingWordOption[],
  requestedPage: number,
  selected: WritingWordOption | undefined,
) {
  const pages = Math.max(
    1,
    Math.ceil(matches.length / WRITING_PICKER_PAGE_SIZE),
  );
  const page = Math.min(pages, Math.max(1, requestedPage));
  const start = (page - 1) * WRITING_PICKER_PAGE_SIZE;
  const visible = matches.slice(start, start + WRITING_PICKER_PAGE_SIZE);
  const pinned =
    selected && !visible.some((option) => option.id === selected.id)
      ? selected
      : undefined;
  return { page, pages, start, visible, pinned };
}
