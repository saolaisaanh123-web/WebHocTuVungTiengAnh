import { useRef } from "react";

export type VisibleMemo<T> = { dependencies: readonly unknown[]; value: T };

/** Keep the last complete read-only view while its screen is hidden. A later
 * visit may reuse it only if every semantic input and clock bucket still match.
 * Hidden updates never certify an old result as current or trigger expensive
 * analysis just to discard it. This cache does not hold or mutate State. */
export function readVisibleMemo<T>(
  previous: VisibleMemo<T> | undefined,
  visible: boolean,
  dependencies: readonly unknown[],
  calculate: () => T,
  fallback: T,
): { cache: VisibleMemo<T> | undefined; value: T } {
  if (!visible) return { cache: previous, value: fallback };
  if (
    previous &&
    previous.dependencies.length === dependencies.length &&
    dependencies.every((value, index) =>
      Object.is(value, previous.dependencies[index]),
    )
  )
    return { cache: previous, value: previous.value };
  const value = calculate();
  return { cache: { dependencies: [...dependencies], value }, value };
}

export function useVisibleMemo<T>(
  visible: boolean,
  calculate: () => T,
  dependencies: readonly unknown[],
  fallback: T,
): T {
  const previous = useRef<VisibleMemo<T> | undefined>(undefined);
  const result = readVisibleMemo(
    previous.current,
    visible,
    dependencies,
    calculate,
    fallback,
  );
  previous.current = result.cache;
  return result.value;
}
