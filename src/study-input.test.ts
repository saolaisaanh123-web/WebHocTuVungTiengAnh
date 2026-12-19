import { describe, expect, it } from "vitest";
import {
  shouldAdvanceStudyOnKeyDown,
  shouldSubmitStudyAnswerOnKeyDown,
  studyAnswerInputProps,
} from "./study-input";

describe("IMP-L1: study input anti-autocorrect props and IME-safe Enter shortcuts", () => {
  it("disables browser spelling/autocorrect aids for objective recall inputs", () => {
    expect(studyAnswerInputProps).toEqual({
      spellCheck: false,
      autoCorrect: "off",
      autoCapitalize: "none",
      autoComplete: "off",
      enterKeyHint: "done",
    });
  });

  it("submits on plain Enter only when allowed and never during IME composition or repeat", () => {
    expect(
      shouldSubmitStudyAnswerOnKeyDown({ key: "Enter" }, { canSubmit: true }),
    ).toBe(true);
    expect(
      shouldSubmitStudyAnswerOnKeyDown({ key: "Enter" }, { canSubmit: false }),
    ).toBe(false);
    expect(
      shouldSubmitStudyAnswerOnKeyDown(
        { key: "Enter", shiftKey: true },
        { canSubmit: true },
      ),
    ).toBe(false);
    expect(
      shouldSubmitStudyAnswerOnKeyDown(
        { key: "Enter", repeat: true },
        { canSubmit: true },
      ),
    ).toBe(false);
    expect(
      shouldSubmitStudyAnswerOnKeyDown(
        { key: "Enter", isComposing: true },
        { canSubmit: true },
      ),
    ).toBe(false);
    expect(
      shouldSubmitStudyAnswerOnKeyDown(
        { key: "Enter", keyCode: 229 },
        { canSubmit: true },
      ),
    ).toBe(false);
  });

  it("advances on Enter after feedback without double-triggering focused controls or IME", () => {
    expect(
      shouldAdvanceStudyOnKeyDown(
        { key: "Enter", target: { tagName: "BODY" } },
        { canAdvance: true },
      ),
    ).toBe(true);
    expect(
      shouldAdvanceStudyOnKeyDown(
        { key: "Enter", target: { tagName: "BUTTON" } },
        { canAdvance: true },
      ),
    ).toBe(false);
    expect(
      shouldAdvanceStudyOnKeyDown(
        { key: "Enter", target: { tagName: "TEXTAREA" } },
        { canAdvance: true },
      ),
    ).toBe(false);
    expect(
      shouldAdvanceStudyOnKeyDown(
        { key: "Enter", isComposing: true, target: { tagName: "BODY" } },
        { canAdvance: true },
      ),
    ).toBe(false);
    expect(
      shouldAdvanceStudyOnKeyDown(
        { key: "Enter", repeat: true, target: { tagName: "BODY" } },
        { canAdvance: true },
      ),
    ).toBe(false);
    expect(
      shouldAdvanceStudyOnKeyDown(
        { key: "Enter", target: { tagName: "BODY" } },
        { canAdvance: false },
      ),
    ).toBe(false);
  });
});
