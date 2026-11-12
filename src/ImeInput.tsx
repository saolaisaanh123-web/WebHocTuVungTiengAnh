import {
  forwardRef,
  useCallback,
  useLayoutEffect,
  useRef,
  type InputHTMLAttributes,
  type TextareaHTMLAttributes,
  type ForwardedRef,
  type FormEvent,
  type CompositionEvent,
  type FocusEvent,
} from "react";

type Editable = HTMLInputElement | HTMLTextAreaElement;
type ImeKey = {
  isComposing?: boolean;
  keyCode?: number;
  which?: number;
  nativeEvent?: { isComposing?: boolean; keyCode?: number; which?: number };
  target?: EventTarget | null;
};
/** Let the input method use Escape/Enter to select or finish its text first.
 * keyCode229 is still sent by some Windows/Android/browser combinations. */
export function isImeKeyboardEvent(event: ImeKey): boolean {
  const native = event.nativeEvent || event;
  return (
    event.isComposing === true ||
    native.isComposing === true ||
    event.keyCode === 229 ||
    event.which === 229 ||
    native.keyCode === 229 ||
    native.which === 229 ||
    (typeof Element !== "undefined" &&
      event.target instanceof Element &&
      event.target.getAttribute("data-ime-composing") === "true")
  );
}

type Shared = {
  value: string;
  onValueChange: (value: string) => void;
  /** Optional lightweight draft persistence; never search/grade provisional text. */
  onCompositionDraft?: (value: string) => void;
};
type InputProps = Omit<
  InputHTMLAttributes<HTMLInputElement>,
  "value" | "defaultValue" | "onChange"
> &
  Shared;
type TextareaProps = Omit<
  TextareaHTMLAttributes<HTMLTextAreaElement>,
  "value" | "defaultValue" | "onChange"
> &
  Shared;

/** Browser-owned editing avoids writing a stale React value/caret over an IME
 * replacement. Prop changes still reset/restore the field when its owner asks;
 * parent rerenders with the same value never rewrite the native edit buffer. */
function useNativeEditing<T extends Editable>(
  value: string,
  onValueChange: (value: string) => void,
  forwardedRef: ForwardedRef<T>,
  onCompositionDraft?: (value: string) => void,
) {
  const node = useRef<T | null>(null);
  const mounted = useRef(false);
  const composing = useRef(false);
  const pendingExternal = useRef<string | undefined>(undefined);
  const resetBoundary = useRef<{ rejected: string; value: string } | undefined>(
    undefined,
  );
  const notified = useRef(value);
  const callback = useRef(onValueChange);
  callback.current = onValueChange;
  const draftCallback = useRef(onCompositionDraft);
  draftCallback.current = onCompositionDraft;
  const initialValue = useRef(value).current;
  const ref = useCallback(
    (element: T | null) => {
      node.current = element;
      if (typeof forwardedRef === "function") forwardedRef(element);
      else if (forwardedRef) forwardedRef.current = element;
    },
    [forwardedRef],
  );
  useLayoutEffect(() => {
    if (!node.current) return;
    if (composing.current) {
      // A different external value is an explicit owner reset, not a native
      // keystroke. Apply it when composition ends, without publishing the old
      // buffer into a newly restored question/thread.
      if (value !== notified.current || pendingExternal.current !== undefined)
        pendingExternal.current = value;
      return;
    }
    if (node.current.value !== value) node.current.value = value;
    notified.current = value;
  }, [value]);
  const applyExternal = () => {
    const text = pendingExternal.current;
    if (text === undefined || !node.current) return false;
    resetBoundary.current = { rejected: node.current.value, value: text };
    node.current.value = text;
    notified.current = text;
    pendingExternal.current = undefined;
    return true;
  };
  const flush = () => {
    if (!mounted.current) return;
    if (applyExternal()) return;
    const text = node.current?.value;
    if (text === undefined || text === notified.current) return;
    notified.current = text;
    callback.current(text);
  };
  useLayoutEffect(() => {
    mounted.current = true;
    // Closing/backgrounding a page must not lose a native composition buffer.
    const keep = () => flush();
    window.addEventListener("pagehide", keep);
    return () => {
      mounted.current = false;
      window.removeEventListener("pagehide", keep);
    };
  }, []);
  const mark = (active: boolean) => {
    composing.current = active;
    node.current?.setAttribute("data-ime-composing", String(active));
  };
  return {
    ref,
    defaultValue: initialValue,
    input(event: FormEvent<T>) {
      const input = event.nativeEvent as InputEvent;
      const reset = resetBoundary.current;
      if (
        reset &&
        (/Composition/i.test(input.inputType || "") ||
          event.currentTarget.value === reset.rejected)
      ) {
        event.currentTarget.value = reset.value;
        return;
      }
      resetBoundary.current = undefined;
      if (input.isComposing) mark(true);
      if (pendingExternal.current !== undefined) return;
      if (composing.current) draftCallback.current?.(event.currentTarget.value);
      else flush();
    },
    start() {
      resetBoundary.current = undefined;
      mark(true);
    },
    end() {
      mark(false);
      // Some engines send the final input after compositionend; read the DOM,
      // never the composition event's data (which can be only a suffix).
      queueMicrotask(() => {
        if (!composing.current) flush();
      });
    },
    blur() {
      mark(false);
      flush();
    },
  };
}

export const ImeInput = forwardRef<HTMLInputElement, InputProps>(
  function ImeInput(
    {
      value,
      onValueChange,
      onCompositionDraft,
      onInput,
      onCompositionStart,
      onCompositionEnd,
      onBlur,
      ...props
    },
    ref,
  ) {
    const editing = useNativeEditing(
      value,
      onValueChange,
      ref,
      onCompositionDraft,
    );
    return (
      <input
        {...props}
        ref={editing.ref}
        defaultValue={editing.defaultValue}
        onInput={(event) => {
          editing.input(event);
          onInput?.(event);
        }}
        onCompositionStart={(event: CompositionEvent<HTMLInputElement>) => {
          editing.start();
          onCompositionStart?.(event);
        }}
        onCompositionEnd={(event: CompositionEvent<HTMLInputElement>) => {
          editing.end();
          onCompositionEnd?.(event);
        }}
        onBlur={(event: FocusEvent<HTMLInputElement>) => {
          editing.blur();
          onBlur?.(event);
        }}
      />
    );
  },
);
export const ImeTextarea = forwardRef<HTMLTextAreaElement, TextareaProps>(
  function ImeTextarea(
    {
      value,
      onValueChange,
      onCompositionDraft,
      onInput,
      onCompositionStart,
      onCompositionEnd,
      onBlur,
      ...props
    },
    ref,
  ) {
    const editing = useNativeEditing(
      value,
      onValueChange,
      ref,
      onCompositionDraft,
    );
    return (
      <textarea
        {...props}
        ref={editing.ref}
        defaultValue={editing.defaultValue}
        onInput={(event) => {
          editing.input(event);
          onInput?.(event);
        }}
        onCompositionStart={(event: CompositionEvent<HTMLTextAreaElement>) => {
          editing.start();
          onCompositionStart?.(event);
        }}
        onCompositionEnd={(event: CompositionEvent<HTMLTextAreaElement>) => {
          editing.end();
          onCompositionEnd?.(event);
        }}
        onBlur={(event: FocusEvent<HTMLTextAreaElement>) => {
          editing.blur();
          onBlur?.(event);
        }}
      />
    );
  },
);
