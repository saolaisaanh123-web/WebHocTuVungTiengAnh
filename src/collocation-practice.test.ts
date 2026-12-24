import { describe, expect, it } from "vitest";
import {
  buildCollocationExercises,
  buildCollocationResult,
  extractCollocationPrompt,
  gradeCollocationAnswer,
} from "./collocation-practice";
import { empty, merge, record, type Word } from "./core";

function makeWord(
  id: string,
  word: string,
  collocation: string,
  pos = "verb",
): Word {
  return {
    id,
    word,
    part_of_speech: pos,
    meaning_vi: `nghĩa của ${word}`,
    example_en: `We ${word} every day.`,
    example_vi: `Chúng tôi ${word} mỗi ngày.`,
    collocation,
    learning_status: "ready",
  };
}

describe("Collocation practice engine", () => {
  it("extracts a blanked prompt containing the target headword", () => {
    const w = makeWord("w1", "draw", "draw a conclusion; draw attention to");
    const prompt = extractCollocationPrompt(w);
    expect(prompt).not.toBeNull();
    expect(prompt!.phrase).toBe("draw a conclusion");
    expect(prompt!.prompt).toBe("______ a conclusion");
  });

  it("builds deterministic 4-option questions and queues missed words into SRS review", () => {
    const words = [
      makeWord("w1", "draw", "draw a conclusion"),
      makeWord("w2", "bear", "bear the cost"),
      makeWord("w3", "issue", "issue a warning"),
      makeWord("w4", "charge", "charge a fee"),
    ];
    let state = merge(empty(), words, "default");
    const qA = buildCollocationExercises(state, 4, 0);
    const qB = buildCollocationExercises(state, 4, 0);
    expect(qA).toHaveLength(4);
    expect(qA.map((q) => q.wordId)).toEqual(qB.map((q) => q.wordId));
    expect(qA[0].options).toHaveLength(4);
    expect(qA[0].options).toContain(qA[0].answer);

    // Grade correct and incorrect answers
    expect(gradeCollocationAnswer(qA[0], qA[0].answer)).toBe(true);
    expect(gradeCollocationAnswer(qA[0], "wrongword")).toBe(false);

    // Missed collocation schedules the word into SRS review (step 0, lapses = 1)
    const wrongResult = buildCollocationResult(qA[0], "wrongword", false, 1500);
    state = record(state, wrongResult, true);
    const sched = state.schedules[`${qA[0].wordId}:4`];
    expect(sched).toBeDefined();
    expect(sched.step).toBe(0);
    expect(sched.lapses).toBe(1);
  });
});
