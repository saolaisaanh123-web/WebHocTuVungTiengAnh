import {
  canPractice,
  contentKey,
  independence,
  type Result,
  type State,
  type Word,
} from "./core";

export type MeaningQuestion = {
  id: string;
  wordId: string;
  headword: string;
  partOfSpeech: string;
  meaningVi: string;
  en: string;
  vi: string;
  options: { id: string; text: string }[];
  correctOptionId: string;
  explanation: string;
  sourceIds: string[];
  authorId: string;
  review: {
    reviewerId: string;
    reviewedAt: string;
    contentSha256: string;
    verdict: string;
  } | null;
};
const files = import.meta.glob<MeaningQuestion[]>(
  ["../data/meaning-checks/*.json", "!../data/meaning-checks/*-review-*.json"],
  { eager: true, import: "default" },
);
export const meaningQuestions = Object.values(files).flat();
export function reviewedMeaningQuestion(q: MeaningQuestion): boolean {
  return (
    !!q.review &&
    q.review.verdict === "approved" &&
    q.review.reviewerId !== q.authorId &&
    !!q.review.reviewerId &&
    Number.isFinite(Date.parse(q.review.reviewedAt)) &&
    /^[a-f0-9]{64}$/.test(q.review.contentSha256) &&
    !!q.en?.trim() &&
    !!q.vi?.trim() &&
    !!q.explanation?.trim() &&
    Array.isArray(q.options) &&
    q.options.length >= 2 &&
    q.options.length <= 6 &&
    q.options.every(
      (o) =>
        typeof o?.id === "string" &&
        !!o.id.trim() &&
        typeof o.text === "string" &&
        !!o.text.trim(),
    ) &&
    new Set(q.options.map((o) => o.id)).size === q.options.length &&
    new Set(q.options.map((o) => o.text.trim())).size === q.options.length &&
    q.options.some((o) => o.id === q.correctOptionId)
  );
}
export function matchesMeaningQuestion(q: MeaningQuestion, w: Word): boolean {
  return (
    reviewedMeaningQuestion(q) &&
    q.wordId === w.id &&
    q.headword === w.word &&
    q.partOfSpeech === w.part_of_speech &&
    q.meaningVi === w.meaning_vi &&
    canPractice(w, 0)
  );
}
/** Weak/encountered words first, then least recently tested; ties never depend on random or reload time. */
export function availableMeaningQuestions(
  state: State,
  now = Date.now(),
): MeaningQuestion[] {
  const last = new Map<string, number>();
  const seen = new Set<string>();
  const weak = new Set<string>();
  for (const r of state.history) {
    const word = state.entries[r.wordId]?.word;
    if (!word || r.time > now || r.contentVersion !== contentKey(word, r.skill))
      continue;
    seen.add(r.wordId);
    if (r.meaningCheck)
      last.set(
        r.meaningCheck.questionId,
        Math.max(last.get(r.meaningCheck.questionId) || 0, r.time),
      );
  }
  // Only the most recent graded check for this skill can define a current weakness.
  const latest = new Map<string, Result>();
  for (const r of state.history) {
    const w = state.entries[r.wordId]?.word;
    if (
      r.skill === 0 &&
      r.first &&
      r.time <= now &&
      r.method !== "ungraded" &&
      w &&
      r.contentVersion === contentKey(w, 0) &&
      (!latest.has(r.wordId) || latest.get(r.wordId)!.time < r.time)
    )
      latest.set(r.wordId, r);
  }
  for (const [id, r] of latest) if (!r.correct || r.hint) weak.add(id);
  return meaningQuestions
    .filter((q) => {
      const e = state.entries[q.wordId];
      return e && !e.archived && matchesMeaningQuestion(q, e.word);
    })
    .sort(
      (a, b) =>
        Number((last.get(a.id) || 0) > now - 86_400_000) -
          Number((last.get(b.id) || 0) > now - 86_400_000) ||
        Number(weak.has(b.wordId)) - Number(weak.has(a.wordId)) ||
        Number(seen.has(b.wordId)) - Number(seen.has(a.wordId)) ||
        (last.get(a.id) || 0) - (last.get(b.id) || 0) ||
        a.id.localeCompare(b.id),
    );
}
export function makeMeaningResult(
  state: State,
  question: MeaningQuestion,
  selected: string,
  frozenVersion: string,
  session: string,
  started: number,
  time = Date.now(),
): Result {
  const word = state.entries[question.wordId]?.word;
  if (
    !Number.isFinite(started) ||
    started < 0 ||
    started > time ||
    !Number.isFinite(time) ||
    state.entries[question.wordId]?.archived ||
    !word ||
    !matchesMeaningQuestion(question, word) ||
    contentKey(word, 0) !== frozenVersion ||
    !question.options.some((o) => o.id === selected)
  )
    throw Error(
      "Mục từ đã thay đổi hoặc lựa chọn không hợp lệ. Kết quả chưa được lưu.",
    );
  const prior = state.history.some(
    (r) => r.session === session && r.wordId === word.id && r.skill === 0,
  );
  return {
    id: crypto.randomUUID(),
    wordId: word.id,
    time,
    skill: 0,
    answer: selected,
    correct: selected === question.correctOptionId,
    hint: false,
    method: "rule",
    elapsed: Math.max(0, time - started),
    session,
    review: `meaning:${session}`,
    gap: 0,
    first: !prior,
    independent:
      !prior &&
      independence(state, word.id, started, 0) &&
      independence(state, word.id, time, 0),
    evidenceVersion: 2,
    scheduled: false,
    contentVersion: frozenVersion,
    meaningCheck: {
      questionId: question.id,
      presentedAt: started,
      en: question.en,
      vi: question.vi,
      options: question.options.map((o) => ({ ...o })),
      selectedOptionId: selected,
      correctOptionId: question.correctOptionId,
      explanation: question.explanation,
      targetVersion: frozenVersion,
    },
  };
}
