import { describe, expect, it } from "vitest";
import { readVisibleMemo } from "./visible-memo";

describe("read-only visible learning views", () => {
  it("reuses completed analysis after draft-only navigation without returning it on a hidden screen", () => {
    const history = [{ id: "answer", correct: true }];
    const schedules = { "apple:1": { due: 100 } };
    const empty = { correct: 0 };
    let computations = 0;
    const calculate = () => ({ correct: ++computations });
    const shown = readVisibleMemo(
      undefined,
      true,
      [history, schedules, 10],
      calculate,
      empty,
    );
    expect(shown.value.correct).toBe(1);
    const hidden = readVisibleMemo(
      shown.cache,
      false,
      [history, schedules, 10],
      calculate,
      empty,
    );
    expect(hidden.value).toBe(empty);
    expect(hidden.cache).toBe(shown.cache);
    const returned = readVisibleMemo(
      hidden.cache,
      true,
      [history, schedules, 10],
      calculate,
      empty,
    );
    expect(returned.value).toBe(shown.value);
    expect(computations).toBe(1);
  });

  it("does not compute while hidden and catches up after real evidence changes", () => {
    const original = [{ id: "answer", correct: true }];
    const revised = [{ id: "answer", correct: false }];
    let computations = 0;
    const shown = readVisibleMemo(
      undefined,
      true,
      [original, 10],
      () => {
        computations++;
        return 1;
      },
      0,
    );
    const hidden = readVisibleMemo(
      shown.cache,
      false,
      [revised, 10],
      () => {
        throw Error("hidden computation");
      },
      0,
    );
    expect(hidden.cache).toBe(shown.cache);
    const returned = readVisibleMemo(
      hidden.cache,
      true,
      [revised, 10],
      () => {
        computations++;
        return 0;
      },
      -1,
    );
    expect(returned.value).toBe(0);
    expect(computations).toBe(2);
    expect(returned.cache?.dependencies[0]).toBe(revised);
  });

  it("invalidates an unchanged corpus at the next clock bucket and retains no mutable dependency array", () => {
    const corpus = { apple: { archived: false } };
    const keys: unknown[] = [corpus, 10];
    const shown = readVisibleMemo(
      undefined,
      true,
      keys,
      () => "before due",
      "hidden",
    );
    keys[1] = 11;
    expect(shown.cache?.dependencies[1]).toBe(10);
    const refreshed = readVisibleMemo(
      shown.cache,
      true,
      keys,
      () => "due",
      "hidden",
    );
    expect(refreshed.value).toBe("due");
    expect(corpus).toEqual({ apple: { archived: false } });
  });
});
