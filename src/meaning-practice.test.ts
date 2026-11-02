import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  contentKey,
  expose,
  empty,
  merge,
  parse,
  record,
  validateBackup,
  type Result,
} from "./core";
import {
  availableMeaningQuestions,
  makeMeaningResult,
  matchesMeaningQuestion,
  meaningQuestions,
  reviewedMeaningQuestion,
} from "./meaning-practice";
import { selectLearningEvidence } from "./evidence";
import { analyzeLearning } from "./analytics";
import { cloudPayload, mergeCloudState } from "./sync";

const words = parse(readFileSync("public/data/vocabulary.txt", "utf8"));
const byId = new Map(words.map((w) => [w.id, w]));
const q = meaningQuestions[0];
const now = Date.now();
const fixture = () =>
  merge(
    empty(),
    meaningQuestions.map((item) => byId.get(item.wordId)!),
    "default",
  );
const result = (
  s = fixture(),
  selected = q.correctOptionId,
  session = "meaning-session",
) =>
  makeMeaningResult(
    s,
    q,
    selected,
    contentKey(s.entries[q.wordId].word, 0),
    session,
    now - 1000,
    now,
  );

describe("Reviewed meaning recognition with alternate contexts", () => {
  it("ships36 independently reviewed exact-sense questions and excludes review ledgers from exercises", () => {
    expect(meaningQuestions).toHaveLength(36);
    expect(new Set(meaningQuestions.map((item) => item.id)).size).toBe(36);
    for (const item of meaningQuestions) {
      const word = byId.get(item.wordId)!;
      expect(matchesMeaningQuestion(item, word), item.id).toBe(true);
      expect(item.en).not.toBe(word.example_en);
      expect(
        matchesMeaningQuestion(item, {
          ...word,
          meaning_vi: "nghĩa riêng khác",
        }),
      ).toBe(false);
      expect(
        matchesMeaningQuestion(item, { ...word, part_of_speech: "noun" }),
      ).toBe(false);
    }
    expect(reviewedMeaningQuestion({ ...q, review: null })).toBe(false);
    expect(
      reviewedMeaningQuestion({
        ...q,
        review: { ...q.review!, reviewerId: q.authorId },
      }),
    ).toBe(false);
    expect(
      reviewedMeaningQuestion({ ...q, options: [q.options[0], q.options[0]] }),
    ).toBe(false);
  });
  it("selects deterministically and rotates least-recent questions without changing a running session", () => {
    const state = fixture();
    expect(availableMeaningQuestions(state)).toEqual(
      availableMeaningQuestions(structuredClone(state)),
    );
    state.session = {
      id: "scheduled",
      queue: [{ id: q.wordId, skill: 1, review: "due" }],
      index: 0,
      started: now,
      count: 1,
      scheduled: true,
    };
    const prior = structuredClone(state.session);
    const next = record(state, result(state), false);
    expect(next.session).toEqual(prior);
    expect(
      availableMeaningQuestions(next)
        .map((item) => item.id)
        .at(-1),
    ).toBe(q.id);
    next.entries[q.wordId].archived = true;
    expect(
      availableMeaningQuestions(next).some((item) => item.id === q.id),
    ).toBe(false);
  });
  it("records an actual choice without changing any SRS or awarding active use", () => {
    const state = fixture();
    state.schedules[`${q.wordId}:0`] = {
      last: now - 10000,
      due: now + 10000,
      step: 3,
    };
    const before = structuredClone(state);
    const next = record(state, result(state), false);
    expect(state).toEqual(before);
    expect(next.schedules).toEqual(state.schedules);
    expect(next.history[0]).toMatchObject({
      correct: true,
      skill: 0,
      method: "rule",
      scheduled: false,
      meaningCheck: {
        questionId: q.id,
        en: q.en,
        vi: q.vi,
        selectedOptionId: q.correctOptionId,
        explanation: q.explanation,
      },
    });
    const report = analyzeLearning(next, now);
    expect(report.words.find((word) => word.id === q.wordId)?.status).not.toBe(
      "active",
    );
    expect(report.words.find((word) => word.id === q.wordId)?.status).not.toBe(
      "retained",
    );
    expect(validateBackup(JSON.parse(JSON.stringify(next)))).toEqual(next);
  });
  it("counts a wrong choice honestly and prevents duplicate session evidence and same-ID replay", () => {
    const state = fixture();
    const wrong = q.options.find((o) => o.id !== q.correctOptionId)!.id;
    const next = record(state, result(state, wrong), false);
    expect(next.history[0].correct).toBe(false);
    expect(availableMeaningQuestions(next)[0].wordId).not.toBe(q.wordId);
    expect(availableMeaningQuestions(next, now + 2 * 86400000)[0].wordId).toBe(
      q.wordId,
    );
    const duplicate = result(next, q.correctOptionId);
    expect(duplicate.first).toBe(false);
    expect(duplicate.independent).toBe(false);
    const after = record(next, duplicate, false);
    expect(after.history[1].first).toBe(false);
    expect(after.history[1].independent).toBe(false);
    expect(record(after, duplicate, false)).toBe(after);
  });
  it("refuses changed senses, mismatched grading, scheduled use and malformed backups", () => {
    const state = fixture(),
      r = result(state);
    state.entries[q.wordId].word.meaning_vi = "nghĩa mới";
    expect(() => record(state, r, false)).toThrow();
    expect(() =>
      makeMeaningResult(
        state,
        q,
        q.correctOptionId,
        r.contentVersion!,
        r.session,
        now,
      ),
    ).toThrow();
    const clean = fixture();
    expect(() => record(clean, { ...r, correct: false }, false)).toThrow();
    expect(() => record(clean, r, true)).toThrow();
    expect(() => record(clean, { ...r, answer: "unknown" }, false)).toThrow();
    for (const change of [
      { skill: 1 },
      { scheduled: true },
      { correct: false },
      { meaningCheck: { ...r.meaningCheck!, options: [] } },
      { meaningCheck: { ...r.meaningCheck!, selectedOptionId: "unknown" } },
    ]) {
      expect(() =>
        validateBackup({ ...clean, history: [{ ...r, ...change }] }),
      ).toThrow();
    }
  });
  it("measures quiet time before presentation and does not turn an overnight open question into delayed recall", () => {
    const day = 86400000;
    const state = expose(fixture(), q.wordId, now - 8 * day);
    const started = now - 8 * day + 10 * 60000;
    const r = makeMeaningResult(
      state,
      q,
      q.correctOptionId,
      contentKey(state.entries[q.wordId].word, 0),
      "left-open",
      started,
      now,
    );
    const next = record(state, r, false);
    expect(next.history[0].independent).toBe(false);
    expect(next.history[0].exposureGap).toBe(10 * 60000);
    expect(selectLearningEvidence(next, now).delayed).toHaveLength(0);
    expect(() =>
      makeMeaningResult(
        state,
        q,
        q.correctOptionId,
        r.contentVersion!,
        "future",
        now + 1,
        now,
      ),
    ).toThrow();
    state.entries[q.wordId].archived = true;
    expect(() =>
      makeMeaningResult(
        state,
        q,
        q.correctOptionId,
        r.contentVersion!,
        "archived",
        now - 1,
        now,
      ),
    ).toThrow();
  });
  it("late-merged contact during an open question invalidates derived rest without rewriting the answer", () => {
    const day = 86400000;
    const state = expose(fixture(), q.wordId, now - 8 * day);
    const started = now - day;
    const r = makeMeaningResult(
      state,
      q,
      q.correctOptionId,
      contentKey(state.entries[q.wordId].word, 0),
      "quiet",
      started,
      now,
    );
    const next = record(state, r, false);
    expect(next.history[0].exposureGap).toBe(7 * day);
    expect(selectLearningEvidence(next, now).delayed).toHaveLength(1);
    const before = structuredClone(next.history);
    const merged = expose(next, q.wordId, started + 60000);
    expect(selectLearningEvidence(merged, now).delayed).toHaveLength(0);
    expect(merged.history).toEqual(before);
  });

  it("merges immutable question snapshots from two devices and restores them from JSON", () => {
    const base = fixture();
    const a = record(base, result(base, q.correctOptionId, "device-a"), false);
    const other = meaningQuestions[1];
    const bAnswer = makeMeaningResult(
      base,
      other,
      other.correctOptionId,
      contentKey(base.entries[other.wordId].word, 0),
      "device-b",
      now - 1000,
      now,
    );
    const b = record(base, bAnswer, false);
    const merged = mergeCloudState(
      cloudPayload(base),
      cloudPayload(a),
      cloudPayload(b),
    );
    expect(merged.conflicts).toHaveLength(0);
    expect(merged.state.history).toHaveLength(2);
    const restored = validateBackup(JSON.parse(JSON.stringify(merged.state)));
    expect(
      restored.history.map((r: Result) => r.meaningCheck?.questionId).sort(),
    ).toEqual([q.id, other.id].sort());
  });
});
