import type { Word } from "./core";
import { vocabularyLookupText } from "./usage";

type IndexOptions = {
  text?: (word: Word) => string;
  now?: () => number;
  schedule?: (work: () => void) => () => void;
  budgetMs?: number;
};
/** Cooperatively build a COMPLETE index. A query never sees a partial corpus,
 * and each short task yields so keyboard/button input can run between slices. */
export function prepareVocabularyLookup(
  words: readonly Word[],
  ready: (index: ReadonlyMap<string, string>) => void,
  options: IndexOptions = {},
): () => void {
  const index = new Map<string, string>();
  const getText = options.text || vocabularyLookupText;
  const now = options.now || (() => performance.now());
  const budget = Math.max(1, options.budgetMs ?? 8);
  let disposed = false,
    cursor = 0,
    cancel: (() => void) | undefined;
  const channel =
    !options.schedule && typeof MessageChannel !== "undefined"
      ? new MessageChannel()
      : undefined;
  let next: (() => void) | undefined;
  if (channel)
    channel.port1.onmessage = () => {
      const work = next;
      next = undefined;
      work?.();
    };
  const schedule =
    options.schedule ||
    ((work: () => void) => {
      if (channel) {
        next = work;
        channel.port2.postMessage(null);
        return () => {
          next = undefined;
        };
      }
      const timer = setTimeout(work, 0);
      return () => clearTimeout(timer);
    });
  const close = () => {
    channel?.port1.close();
    channel?.port2.close();
  };
  const step = () => {
    if (disposed) return;
    const start = now();
    do {
      if (cursor >= words.length) break;
      const word = words[cursor++];
      index.set(word.id, getText(word));
    } while (cursor < words.length && now() - start < budget);
    if (disposed) return;
    if (cursor === words.length) {
      close();
      ready(index);
    } else cancel = schedule(step);
  };
  cancel = schedule(step);
  return () => {
    disposed = true;
    cancel?.();
    next = undefined;
    close();
  };
}
