import { describe, expect, it } from "vitest";
import { isImeKeyboardEvent } from "./ImeInput";

describe("input-method keyboard ownership", () => {
  it("does not treat IME confirmation/cancellation keys as application shortcuts", () => {
    for (const event of [
      { isComposing: true, keyCode: 13 },
      { keyCode: 229 },
      { which: 229 },
      { nativeEvent: { isComposing: true } },
      { nativeEvent: { keyCode: 229 } },
    ])
      expect(isImeKeyboardEvent(event)).toBe(true);
  });
  it("leaves ordinary Escape, Tab and Enter available to their owners", () => {
    for (const keyCode of [9, 13, 27])
      expect(isImeKeyboardEvent({ isComposing: false, keyCode })).toBe(false);
  });
});
