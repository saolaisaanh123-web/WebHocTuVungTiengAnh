import { describe, expect, it } from "vitest";
import {
  empty,
  merge,
  record,
  validateBackup,
  type Result,
  type State,
  type Word,
} from "./core";
import { planScheduledStudy } from "./session-planning";

const DAY = 86_400_000;
const BASE = Date.UTC(2026, 2, 1, 12);
const atDay = (offset: number) => BASE + offset * DAY;

function makeWord(index: number): Word {
  return {
    id: `contract-word-${index}`,
    word: `term${index}`,
    part_of_speech: "noun",
    meaning_vi: `nghĩa ${index}`,
    example_en: `We studied term${index} carefully.`,
    example_vi: `Chúng tôi đã học term${index} cẩn thận.`,
    content_status: "reviewed",
    learning_status: "ready",
  };
}

function makeResult(
  wordId: string,
  dayOffset: number,
  overrides: Partial<Result> = {},
): Result {
  const skill = overrides.skill ?? 1;
  return {
    id: `res-${wordId}-${dayOffset}-${skill}-${overrides.hint ? "h" : "c"}-${overrides.correct === false ? "w" : "r"}`,
    wordId,
    skill,
    time: atDay(dayOffset),
    answer: "term0",
    correct: true,
    hint: false,
    method: skill === 0 || skill === 2 ? "self" : "rule",
    elapsed: 1500,
    session: `sess-${dayOffset}`,
    review: `rev-${wordId}-${dayOffset}-${skill}`,
    gap: 0,
    first: true,
    evidenceVersion: 2,
    independent: true,
    audioPlayed: true,
    ...overrides,
  };
}

describe("SRS & daily-cap contract table", () => {
  it.each([
    { step: 0, reviewDay: 0, expectedStep: 0, expectedDays: 1 },
    { step: 1, reviewDay: 1, expectedStep: 1, expectedDays: 3 },
    { step: 2, reviewDay: 4, expectedStep: 2, expectedDays: 7 },
    { step: 3, reviewDay: 11, expectedStep: 3, expectedDays: 14 },
    { step: 4, reviewDay: 25, expectedStep: 4, expectedDays: 30 },
  ])(
    "advances base SRS step $step on due unaided answer -> +$expectedDays days",
    ({ step, reviewDay, expectedStep, expectedDays }) => {
      const w = makeWord(0);
      let state = merge(empty(), [w], "default");
      const dueDays = [0, 1, 4, 11, 25];
      for (let i = 0; i <= step; i++) {
        state = record(state, makeResult(w.id, dueDays[i], { skill: 1 }), true);
      }
      const sched = state.schedules[`${w.id}:1`];
      expect(sched.step).toBe(expectedStep);
      expect((sched.due - atDay(reviewDay)) / DAY).toBe(expectedDays);
    },
  );

  it.each([
    {
      label: "incorrect answer resets stage to 0 and schedules +1 day",
      action: { correct: false, hint: false, dayOffset: 11 },
      expectedStep: 0,
      expectedDueDay: 12,
    },
    {
      label: "hinted correct keeps stage 2 and schedules +1 day",
      action: { correct: true, hint: true, dayOffset: 11 },
      expectedStep: 2,
      expectedDueDay: 12,
    },
    {
      label: "early correct before due date preserves stage 2 and due day 11",
      action: { correct: true, hint: false, dayOffset: 6 },
      expectedStep: 2,
      expectedDueDay: 11,
    },
  ])("$label", ({ action, expectedStep, expectedDueDay }) => {
    const w = makeWord(0);
    let state = merge(empty(), [w], "default");
    for (const d of [0, 1, 4]) {
      state = record(state, makeResult(w.id, d, { skill: 1 }), true);
    }
    state = record(
      state,
      makeResult(w.id, action.dayOffset, {
        skill: 1,
        correct: action.correct,
        hint: action.hint,
      }),
      true,
    );
    const sched = state.schedules[`${w.id}:1`];
    expect(sched.step).toBe(expectedStep);
    expect(sched.due).toBe(atDay(expectedDueDay));
  });

  it("softens lapse step-down for mature cards (step 3 -> 3d, step 4 -> 7d) while keeping consecutive lapses at 1d (SRS-1)", () => {
    const w3 = makeWord(30);
    let s3 = merge(empty(), [w3], "default");
    for (const d of [0, 1, 4, 11]) {
      s3 = record(s3, makeResult(w3.id, d, { skill: 1 }), true);
    }
    expect(s3.schedules[`${w3.id}:1`].step).toBe(3);
    s3 = record(s3, makeResult(w3.id, 25, { skill: 1, correct: false }), true);
    expect(s3.schedules[`${w3.id}:1`]).toMatchObject({
      step: 1,
      due: atDay(28),
    });

    const w4 = makeWord(40);
    let s4 = merge(empty(), [w4], "default");
    for (const d of [0, 1, 4, 11, 25]) {
      s4 = record(s4, makeResult(w4.id, d, { skill: 1 }), true);
    }
    expect(s4.schedules[`${w4.id}:1`].step).toBe(4);
    s4 = record(s4, makeResult(w4.id, 55, { skill: 1, correct: false }), true);
    expect(s4.schedules[`${w4.id}:1`]).toMatchObject({
      step: 2,
      due: atDay(62),
    });
    // A second lapse from step 2 drops all the way back to step 0 (+1 day).
    s4 = record(s4, makeResult(w4.id, 62, { skill: 1, correct: false }), true);
    expect(s4.schedules[`${w4.id}:1`]).toMatchObject({
      step: 0,
      due: atDay(63),
    });
  });

  it("caps self-assessed skills at 30 days while objective skills extend 60 -> 90 -> 180", () => {
    const w = makeWord(0);
    let selfState = merge(empty(), [w], "default");
    let objState = merge(empty(), [w], "default");
    for (const d of [0, 1, 4, 11, 25]) {
      selfState = record(selfState, makeResult(w.id, d, { skill: 0 }), true);
      objState = record(objState, makeResult(w.id, d, { skill: 1 }), true);
    }
    selfState = record(selfState, makeResult(w.id, 55, { skill: 0 }), true);
    expect((selfState.schedules[`${w.id}:0`].due - atDay(55)) / DAY).toBe(30);

    for (const [reviewDay, expectedGap] of [
      [55, 60],
      [115, 90],
      [205, 180],
      [385, 180],
    ]) {
      objState = record(
        objState,
        makeResult(w.id, reviewDay, { skill: 1 }),
        true,
      );
      expect(
        (objState.schedules[`${w.id}:1`].due - atDay(reviewDay)) / DAY,
      ).toBe(expectedGap);
    }
  });

  it("logs optional prevStep and scheduledDue on scheduled reviews and keeps legacy backups valid (A-02)", () => {
    const w = makeWord(99);
    let state: State = merge(empty(), [w], "default");
    state = record(state, makeResult(w.id, 0, { skill: 1 }), true);
    expect(state.history[0].prevStep).toBeUndefined();
    expect(state.history[0].scheduledDue).toBeUndefined();

    const firstDue = state.schedules[`${w.id}:1`].due;
    state = record(state, makeResult(w.id, 2, { skill: 1 }), true);
    expect(state.history[1].prevStep).toBe(0);
    expect(state.history[1].scheduledDue).toBe(firstDue);

    expect(() => validateBackup(structuredClone(state))).not.toThrow();
    const roundTripped = validateBackup(JSON.parse(JSON.stringify(state)));
    expect(roundTripped.history[1].prevStep).toBe(0);
    expect(roundTripped.history[1].scheduledDue).toBe(firstDue);
    expect(roundTripped.history[1].elapsed).toBe(1500);
    expect(roundTripped.history[1].correct).toBe(true);
    const bad = structuredClone(state);
    bad.history[1].prevStep = 99;
    expect(() => validateBackup(bad)).toThrow();
  });

  it("tracks per-card lapses and ease, tightens intervals for leech cards, and preserves legacy backups", () => {
    const w = makeWord(101);
    let state: State = merge(empty(), [w], "default");
    const key = `${w.id}:1`;

    // Legacy schedule without lapses/ease remains valid in backup import
    const legacy = structuredClone(state);
    legacy.schedules[key] = { step: 1, last: atDay(0), due: atDay(3) };
    expect(() => validateBackup(legacy)).not.toThrow();

    // Two lapses drop ease from 2.5 -> 2.1 and set lapses = 2
    state = record(
      state,
      makeResult(w.id, 0, { skill: 1, correct: true }),
      true,
    );
    state = record(
      state,
      makeResult(w.id, 2, { skill: 1, correct: false }),
      true,
    );
    state = record(
      state,
      makeResult(w.id, 4, { skill: 1, correct: false }),
      true,
    );
    expect(state.schedules[key].lapses).toBe(2);
    expect(state.schedules[key].ease).toBe(2.15);

    // Recovering to step 2 (base 7 days) tightens interval proportionally to ease/2.5
    state = record(
      state,
      makeResult(w.id, 6, { skill: 1, correct: true }),
      true,
    );
    state = record(
      state,
      makeResult(w.id, 10, { skill: 1, correct: true }),
      true,
    );
    const sched = state.schedules[key];
    expect(sched.step).toBe(2);
    expect(sched.lapses).toBe(2);
    const days = Math.round((sched.due - sched.last) / 86_400_000);
    expect(days).toBeLessThan(7);
    expect(days).toBeGreaterThanOrEqual(5);

    // Reject corrupted ease/lapses in backup
    const badEase = structuredClone(state);
    badEase.schedules[key].ease = 0.5;
    expect(() => validateBackup(badEase)).toThrow();
    const badLapses = structuredClone(state);
    badLapses.schedules[key].lapses = -1;
    expect(() => validateBackup(badLapses)).toThrow();
  });

  it.each([
    { dueReviews: 0, expectedFreshWords: 5, expectedReviewTasks: 0 },
    { dueReviews: 20, expectedFreshWords: 5, expectedReviewTasks: 20 },
    { dueReviews: 21, expectedFreshWords: 2, expectedReviewTasks: 21 },
    { dueReviews: 26, expectedFreshWords: 0, expectedReviewTasks: 26 },
    { dueReviews: 50, expectedFreshWords: 0, expectedReviewTasks: 40 },
  ])(
    "plans $dueReviews due reviews -> $expectedReviewTasks reviews, $expectedFreshWords fresh words",
    ({ dueReviews, expectedFreshWords, expectedReviewTasks }) => {
      const words = Array.from({ length: 60 }, (_, i) => makeWord(i));
      const state: State = merge(empty(), words, "default");
      state.studySkills = [0, 1];
      expect(state.daily).toBe(5);
      for (let i = 0; i < dueReviews; i++) {
        const w = words[i];
        state.entries[w.id].enrolled = true;
        state.entries[w.id].enrolledAt = atDay(-5);
        state.schedules[`${w.id}:0`] = {
          step: 0,
          due: atDay(-1),
          last: atDay(-2),
        };
        for (const s of [1, 2, 3, 4]) {
          state.schedules[`${w.id}:${s}`] = {
            step: 1,
            due: atDay(10),
            last: atDay(-2),
          };
        }
      }
      const active = Object.values(state.entries);
      const fresh = active.filter((entry) => !entry.enrolled);
      const plan = planScheduledStudy(state, active, fresh, atDay(0));
      const totalTasks =
        plan.reviews.length +
        plan.continuing.length +
        plan.introductions.length;
      expect(plan.reviews).toHaveLength(expectedReviewTasks);
      expect(plan.freshWords).toBe(expectedFreshWords);
      expect(plan.taskLimit).toBe(40);
      expect(plan.budgetMinutes).toBe(20);
      expect(totalTasks).toBeLessThanOrEqual(40);
    },
  );
});
