import { isImeKeyboardEvent } from "./ImeInput";

/** Shared attributes for objective spelling/cloze/dictation inputs (skills 1, 3, 4)
 * so mobile keyboards and browser spellcheckers do not reveal or alter answers. */
export const studyAnswerInputProps = {
  spellCheck: false,
  autoCorrect: "off",
  autoCapitalize: "none",
  autoComplete: "off",
  enterKeyHint: "done",
} as const;

type StudyKeyEvent = {
  key: string;
  shiftKey?: boolean;
  ctrlKey?: boolean;
  metaKey?: boolean;
  altKey?: boolean;
  repeat?: boolean;
  isComposing?: boolean;
  keyCode?: number;
  which?: number;
  nativeEvent?: { isComposing?: boolean; keyCode?: number; which?: number };
  target?: { tagName?: string } | EventTarget | null;
};

const interactiveTags = new Set([
  "BUTTON",
  "A",
  "INPUT",
  "TEXTAREA",
  "SELECT",
  "SUMMARY",
]);

function isPlainEnter(event: StudyKeyEvent): boolean {
  return (
    event.key === "Enter" &&
    !event.shiftKey &&
    !event.ctrlKey &&
    !event.metaKey &&
    !event.altKey &&
    !event.repeat &&
    !isImeKeyboardEvent(event as Parameters<typeof isImeKeyboardEvent>[0])
  );
}

export function shouldSubmitStudyAnswerOnKeyDown(
  event: StudyKeyEvent,
  options: { canSubmit: boolean },
): boolean {
  return options.canSubmit && isPlainEnter(event);
}

export function shouldAdvanceStudyOnKeyDown(
  event: StudyKeyEvent,
  options: { canAdvance: boolean },
): boolean {
  if (!options.canAdvance || !isPlainEnter(event)) return false;
  const tag =
    event.target && "tagName" in event.target
      ? String(event.target.tagName || "").toUpperCase()
      : "";
  return !interactiveTags.has(tag);
}
