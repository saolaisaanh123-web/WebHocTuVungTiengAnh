import {
  canPractice,
  contentKey,
  frequencyScore,
  grade,
  type Result,
  type State,
  type Word,
} from "./core";
import { effectiveCollocation } from "./vocabulary-enrichment";

export type CollocationQuestion = {
  wordId: string;
  word: Word;
  phrase: string;
  prompt: string;
  answer: string;
  options: string[];
  sourceNote: string;
};

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function stableHash(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/**
 * Picks a clean collocation phrase containing the target headword (2–6 words)
 * and blanks out the target headword so learners practise exact word-collocate pairing.
 */
export function extractCollocationPrompt(
  word: Word,
): { phrase: string; prompt: string; sourceNote: string } | null {
  const { collocation, source, status } = effectiveCollocation(word);
  if (!collocation) return null;

  const target = (word.word || "").trim();
  if (!target || target.length < 2) return null;

  const re = new RegExp(
    `(?<![a-zA-Z0-9])${escapeRegExp(target)}(?![a-zA-Z0-9])`,
    "i",
  );
  const candidates = collocation
    .split(/[;|]/)
    .map((s) => s.trim())
    .filter((s) => {
      const tokens = s.split(/\s+/);
      return tokens.length >= 2 && tokens.length <= 6 && re.test(s);
    });

  if (!candidates.length) return null;
  const phrase = candidates[0];
  const prompt = phrase.replace(re, "______");
  if (prompt === phrase) return null;

  const sourceNote =
    source === "enrichment"
      ? `UD English-EWT + Google Web 1T (${status === "verified" ? "2 corpus" : "1 corpus"})`
      : "Kho từ chuẩn";

  return { phrase, prompt, sourceNote };
}

/**
 * Deterministically builds up to `limit` collocation exercises from eligible
 * study entries, prioritizing enrolled/lapsed words and high-frequency words.
 */
export function buildCollocationExercises(
  state: State,
  limit = 10,
  seedOffset = 0,
): CollocationQuestion[] {
  const eligible = Object.values(state.entries).filter(
    (e) => !e.archived && !e.known && canPractice(e.word, 4),
  );

  const withPrompt: Array<{
    entry: State["entries"][string];
    phrase: string;
    prompt: string;
    sourceNote: string;
    priority: number;
  }> = [];

  for (const entry of eligible) {
    const extracted = extractCollocationPrompt(entry.word);
    if (!extracted) continue;
    const lapses = Object.entries(state.schedules)
      .filter(([k]) => k.startsWith(`${entry.word.id}:`))
      .reduce((sum, [, s]) => sum + (s.lapses ?? 0), 0);
    const freq = frequencyScore(entry.word) ?? 0;
    const priority =
      (lapses > 0 ? 100 + lapses * 10 : 0) + (entry.enrolled ? 20 : 0) + freq;
    withPrompt.push({ entry, ...extracted, priority });
  }

  withPrompt.sort(
    (a, b) =>
      b.priority - a.priority ||
      stableHash(`${a.entry.word.id}:${seedOffset}`) -
        stableHash(`${b.entry.word.id}:${seedOffset}`),
  );

  const selected = withPrompt.slice(0, limit);
  const allByPos = new Map<string, string[]>();
  for (const e of eligible) {
    const pos = (e.word.part_of_speech || "other").toLowerCase();
    const list = allByPos.get(pos) || [];
    const w = e.word.word.trim();
    if (w && !list.includes(w)) list.push(w);
    allByPos.set(pos, list);
  }
  const fallbackWords = eligible.map((e) => e.word.word.trim()).filter(Boolean);

  return selected.map((item, idx) => {
    const pos = (item.entry.word.part_of_speech || "other").toLowerCase();
    const pool = (allByPos.get(pos) || fallbackWords).filter(
      (w) => w.toLowerCase() !== item.entry.word.word.trim().toLowerCase(),
    );
    const distractors: string[] = [];
    const step = Math.max(1, Math.floor(pool.length / 7));
    const start =
      stableHash(`${item.entry.word.id}:${idx}:${seedOffset}`) %
      Math.max(1, pool.length);
    for (let k = 0; k < pool.length && distractors.length < 3; k++) {
      const cand = pool[(start + k * step) % pool.length];
      if (!distractors.includes(cand)) distractors.push(cand);
    }
    const options = [item.entry.word.word.trim(), ...distractors].sort(
      (a, b) =>
        stableHash(`${item.entry.word.id}:${a}:${seedOffset}`) -
        stableHash(`${item.entry.word.id}:${b}:${seedOffset}`),
    );
    return {
      wordId: item.entry.word.id,
      word: item.entry.word,
      phrase: item.phrase,
      prompt: item.prompt,
      answer: item.entry.word.word.trim(),
      options,
      sourceNote: item.sourceNote,
    };
  });
}

export function gradeCollocationAnswer(
  question: CollocationQuestion,
  input: string,
): boolean {
  return grade(input, question.word);
}

/**
 * Creates a Result object for a collocation drill attempt (skill 4: contextual use).
 * Callers pass `scheduled = !correct` to record() so missed words immediately enter
 * the SRS review queue without inflating schedules on casual correct practice.
 */
export function buildCollocationResult(
  question: CollocationQuestion,
  input: string,
  correct: boolean,
  elapsedMs: number,
  now = Date.now(),
): Result {
  return {
    id: `col-${question.wordId}-${now}`,
    wordId: question.wordId,
    time: now,
    skill: 4,
    answer: input.trim(),
    correct,
    hint: false,
    method: "rule",
    elapsed: Math.max(0, Math.round(elapsedMs)),
    session: `collocation-${Math.floor(now / 1000)}`,
    review: `col-${question.wordId}-${now}`,
    gap: 0,
    first: true,
    scheduled: !correct,
    contentVersion: contentKey(question.word),
    assessmentNote: `Collocation: ${question.phrase}`,
  };
}
