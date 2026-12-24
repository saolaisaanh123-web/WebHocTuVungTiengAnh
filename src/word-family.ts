import type { Entry } from "./core";

// Conservative English derivational suffixes ordered longest-first.
// Only applied when the resulting stem has >= 4 letters to avoid false pairs
// (e.g., "car" vs "careful", "man" vs "manage").
const DERIVATIONAL_SUFFIXES = [
  "ization",
  "isation",
  "ational",
  "iveness",
  "fulness",
  "ousness",
  "ability",
  "ibility",
  "ically",
  "ations",
  "ation",
  "ition",
  "ative",
  "ement",
  "ingly",
  "edly",
  "ness",
  "ment",
  "able",
  "ible",
  "ical",
  "ious",
  "eous",
  "less",
  "ship",
  "hood",
  "ance",
  "ence",
  "ancy",
  "ency",
  "ity",
  "ion",
  "ize",
  "ise",
  "ify",
  "ful",
  "ous",
  "ive",
  "ist",
  "ism",
  "ary",
  "ory",
  "ing",
  "al",
  "ic",
  "ly",
  "er",
  "or",
  "ed",
];

/**
 * Extracts a conservative morphological root key for single-word alphabetic entries.
 * Returns empty string for multi-word expressions or short words (< 4 chars).
 */
export function morphologicalRoot(rawWord: string): string {
  const w = (rawWord || "").trim().toLowerCase();
  if (!/^[a-z]{4,}$/.test(w)) return "";

  let stem = w;
  for (let pass = 0; pass < 2; pass++) {
    let matched = false;
    for (const suf of DERIVATIONAL_SUFFIXES) {
      if (stem.endsWith(suf) && stem.length - suf.length >= 4) {
        stem = stem.slice(0, -suf.length);
        // Normalize trailing doubled consonant (e.g. "runn" -> "run" skipped by len>=4, "plann" -> "plan")
        if (
          stem.length >= 5 &&
          stem[stem.length - 1] === stem[stem.length - 2] &&
          /[bcdfghjklmnpqrstvwxz]/.test(stem[stem.length - 1])
        ) {
          stem = stem.slice(0, -1);
        }
        matched = true;
        break;
      }
    }
    if (!matched) break;
  }

  // Strip silent final 'e' or 'y' when stem stays >= 4 chars so
  // "create"/"creation" -> "creat", "economy"/"economic" -> "econom", "happy"/"happiness" -> "happ"
  if (
    stem.length >= 5 &&
    (stem.endsWith("e") || stem.endsWith("y") || stem.endsWith("i"))
  ) {
    stem = stem.slice(0, -1);
  }
  return stem.length >= 4 ? stem : "";
}

export type WordFamilyMember = {
  id: string;
  word: string;
  partOfSpeech: string;
  meaningVi: string;
  level: string;
};

/**
 * Finds real word-family siblings present in the learner's corpus (never invents words).
 * Excludes the current entry itself and duplicate headwords, capped at `limit`.
 */
export function findWordFamily(
  target: Entry,
  entries: Readonly<Record<string, Entry>>,
  limit = 8,
): WordFamilyMember[] {
  const root = morphologicalRoot(target.word.word);
  if (!root) return [];

  const targetLower = target.word.word.trim().toLowerCase();
  const seenWords = new Set<string>([targetLower]);
  const results: WordFamilyMember[] = [];

  for (const entry of Object.values(entries)) {
    if (entry.archived || entry.word.id === target.word.id) continue;
    const w = entry.word.word.trim().toLowerCase();
    if (!w || seenWords.has(w)) continue;
    if (morphologicalRoot(w) !== root) continue;
    // Extra guard: require shared 4-letter prefix to prevent unrelated roots colliding
    if (w.slice(0, 4) !== targetLower.slice(0, 4)) continue;

    seenWords.add(w);
    results.push({
      id: entry.word.id,
      word: entry.word.word.trim(),
      partOfSpeech: entry.word.part_of_speech || "",
      meaningVi: entry.word.meaning_vi || "",
      level: entry.word.level || "",
    });
  }

  results.sort((a, b) => a.word.localeCompare(b.word));
  return results.slice(0, limit);
}
