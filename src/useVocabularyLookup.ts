import { useEffect, useRef, useState } from "react";
import type { Entry, Word } from "./core";
import { prepareVocabularyLookup } from "./vocabulary-search";

/** Archived/personal metadata can change without rewriting word content.
 * Keep a stable word list while preserving exact order and object identity. */
export function useVocabularyLookup(
  entries: readonly Entry[],
  enabled: boolean,
) {
  const previous = useRef<readonly Word[]>([]);
  const previousEntries = useRef<readonly Entry[] | undefined>(undefined);
  if (previousEntries.current !== entries) {
    const incoming = entries.map((entry) => entry.word);
    if (
      incoming.length !== previous.current.length ||
      incoming.some((word, i) => word !== previous.current[i])
    )
      previous.current = incoming;
    previousEntries.current = entries;
  }
  const words = previous.current;
  const [result, setResult] = useState<{
    words: readonly Word[];
    index: ReadonlyMap<string, string>;
  }>();
  useEffect(() => {
    if (!enabled || result?.words === words) return;
    return prepareVocabularyLookup(words, (index) =>
      setResult({ words, index }),
    );
  }, [words, enabled, result?.words]);
  const ready = result?.words === words;
  return { index: ready ? result.index : undefined, ready };
}
