import { afterEach, describe, expect, it, vi } from "vitest";
import { observeVisibleExposures } from "./useVisibleExposure";

type FakeElement = {
  dataset: { exposureId?: string };
  getBoundingClientRect: () => {
    left: number;
    right: number;
    top: number;
    bottom: number;
    width: number;
    height: number;
  };
  contains: (other: unknown) => boolean;
};

function makeCell(id: string, top: number): FakeElement {
  const cell: FakeElement = {
    dataset: { exposureId: id },
    getBoundingClientRect: () => ({
      left: 10,
      right: 110,
      top,
      bottom: top + 24,
      width: 100,
      height: 24,
    }),
    contains: (other) => other === cell,
  };
  return cell;
}

describe("useVisibleExposure duplicate-id race protection", () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("flushes only once when two elements share the same data-exposure-id and enter slightly apart", () => {
    vi.useFakeTimers();
    const cellA = makeCell("interested", 20);
    const cellB = makeCell("interested", 60);
    let observerCallback:
      | ((
          entries: {
            target: unknown;
            isIntersecting: boolean;
            intersectionRatio: number;
          }[],
        ) => void)
      | undefined;

    class FakeIntersectionObserver {
      constructor(
        cb: (
          entries: {
            target: unknown;
            isIntersecting: boolean;
            intersectionRatio: number;
          }[],
        ) => void,
      ) {
        observerCallback = cb;
      }
      observe() {}
      disconnect() {}
    }

    vi.stubGlobal("IntersectionObserver", FakeIntersectionObserver);
    vi.stubGlobal("window", {
      innerWidth: 390,
      innerHeight: 844,
      IntersectionObserver: FakeIntersectionObserver,
    });
    vi.stubGlobal("document", {
      visibilityState: "visible",
      elementFromPoint: (_x: number, y: number) => (y < 50 ? cellA : cellB),
      addEventListener: () => {},
      removeEventListener: () => {},
    });

    const container = {
      querySelectorAll: () => [cellA, cellB],
    } as unknown as HTMLElement;

    const flushes: string[][] = [];
    const cleanup = observeVisibleExposures(container, (ids) => {
      flushes.push(ids);
    });

    // Cell A becomes visible at t=0; Cell B (same exposureId "interested") becomes visible at t=50ms.
    observerCallback!([
      { target: cellA, isIntersecting: true, intersectionRatio: 1 },
    ]);
    vi.advanceTimersByTime(50);
    observerCallback!([
      { target: cellB, isIntersecting: true, intersectionRatio: 1 },
    ]);

    // Advance past both 700ms dwells and flush timers.
    vi.advanceTimersByTime(800);
    cleanup();

    expect(flushes).toEqual([["interested"]]);
  });
});
