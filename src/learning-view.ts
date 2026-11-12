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
export function stabilizeLearningView(
  previous: State | undefined,
  current: State,
): State {
  if (!previous || previous === current) return current;
  const next = { ...current };
  for (const key of referenceFields) {
    if (sameData(previous[key], current[key])) {
      // Each assignment retains the same concrete field type and exact data.
      (next as unknown as Record<string, unknown>)[key] = previous[key];
    }
  }
  return next;
}
