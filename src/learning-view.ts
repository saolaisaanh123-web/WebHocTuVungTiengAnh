import type { State } from "./core";

/** IndexedDB returns new containers even when a draft-only save changed no
 * learning data. Preserve equivalent read-model references without changing
 * durable state, IDs, timestamps, schedules, or any answer/evidence rules. */
function sameData(left: unknown, right: unknown): boolean {
  if (Object.is(left, right)) return true;
  if (!left || !right || typeof left !== "object" || typeof right !== "object")
    return false;
  if (Array.isArray(left) !== Array.isArray(right)) return false;
  const a = left as Record<string, unknown>,
    b = right as Record<string, unknown>;
  const keys = Object.keys(a);
  if (keys.length !== Object.keys(b).length) return false;
  return keys.every((key) => Object.hasOwn(b, key) && sameData(a[key], b[key]));
}
const referenceFields = [
  "entries",
  "history",
  "schedules",
  "exposures",
  "exposureEvents",
  "writing",
  "conversations",
  "studySkills",
] as const;
export type LearningViewSnapshot = { source: State; view: State };

export function advanceLearningView(
  previous: LearningViewSnapshot | undefined,
  current: State,
): LearningViewSnapshot {
  if (!previous) return { source: current, view: current };
  if (previous.source === current) return previous;
  const next = { ...current };
  for (const key of referenceFields) {
    // Compare consecutive storage reads. Their unchanged vocabulary objects
    // share the storage cache's references. Comparing with the retained view
    // instead would repeatedly traverse every field of the first corpus copy.
    if (sameData(previous.source[key], current[key])) {
      // Each assignment retains the same concrete field type and exact data.
      (next as unknown as Record<string, unknown>)[key] = previous.view[key];
    }
  }
  return { source: current, view: next };
}
