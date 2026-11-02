import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchPublicAssetText } from "./startup-assets";

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("bounded first-load public assets", () => {
  it("returns the exact source text and releases its timer", async () => {
    vi.useFakeTimers();
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("id: exact\n")),
    );
    expect(await fetchPublicAssetText("/data/vocabulary.txt")).toBe(
      "id: exact\n",
    );
    expect(vi.getTimerCount()).toBe(0);
    expect(fetch).toHaveBeenCalledWith(
      "/data/vocabulary.txt",
      expect.objectContaining({
        cache: "no-cache",
        signal: expect.any(AbortSignal),
      }),
    );
  });

  it("times out a request that never returns headers and aborts the transfer", async () => {
    vi.useFakeTimers();
    let requestSignal: AbortSignal | undefined;
    vi.stubGlobal(
      "fetch",
      vi.fn((_url, options) => {
        requestSignal = options.signal;
        return new Promise(() => {});
      }),
    );
    const pending = expect(
      fetchPublicAssetText("/data/vocabulary.txt", { timeoutMs: 250 }),
    ).rejects.toThrow(/Kết nối quá chậm/);
    await vi.advanceTimersByTimeAsync(250);
    await pending;
    expect(requestSignal?.aborted).toBe(true);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("also bounds a body stalled after successful headers", async () => {
    vi.useFakeTimers();
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({ ok: true, text: () => new Promise(() => {}) })),
    );
    const pending = expect(
      fetchPublicAssetText("/data/vocabulary.txt", { timeoutMs: 250 }),
    ).rejects.toThrow(/Kết nối quá chậm/);
    await vi.advanceTimersByTimeAsync(250);
    await pending;
    expect(vi.getTimerCount()).toBe(0);
  });

  it("keeps network/HTTP failures actionable without parsing invalid data", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("failure", { status: 503 })),
    );
    await expect(fetchPublicAssetText("/data/vocabulary.txt")).rejects.toThrow(
      /HTTP 503/,
    );
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw Error("offline");
      }),
    );
    await expect(fetchPublicAssetText("/data/vocabulary.txt")).rejects.toThrow(
      "offline",
    );
  });

  it("cancels a superseded startup attempt, including stalled bodies", async () => {
    vi.useFakeTimers();
    const controller = new AbortController();
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({ ok: true, text: () => new Promise(() => {}) })),
    );
    const pending = expect(
      fetchPublicAssetText("/data/vocabulary.txt", {
        signal: controller.signal,
      }),
    ).rejects.toMatchObject({ name: "AbortError" });
    controller.abort();
    await pending;
    expect(vi.getTimerCount()).toBe(0);
    await expect(
      fetchPublicAssetText("/data/vocabulary.txt", {
        signal: controller.signal,
      }),
    ).rejects.toMatchObject({ name: "AbortError" });
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(vi.getTimerCount()).toBe(0);
  });
});
