/** Bound both fetching headers and reading the body. A server can accept a
 * connection and then stall at either stage; saved local data must remain usable
 * and a first visit must eventually offer retry/backup rather than wait forever.
 * This helper is only for public packaged content, never account/private data. */
export async function fetchPublicAssetText(
  url: string,
  options: { timeoutMs?: number; signal?: AbortSignal } = {},
): Promise<string> {
  const controller = new AbortController();
  const signal = options.signal;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let abortListener: (() => void) | undefined;
  const stopped = new Promise<never>((_, reject) => {
    abortListener = () => {
      controller.abort();
      reject(new DOMException("Đã dừng tải dữ liệu.", "AbortError"));
    };
    if (signal?.aborted) abortListener();
    else signal?.addEventListener("abort", abortListener, { once: true });
    timer = setTimeout(() => {
      controller.abort();
      reject(Error("Kết nối quá chậm; hãy kiểm tra mạng rồi thử tải lại."));
    }, options.timeoutMs ?? 30_000);
  });
  try {
    if (signal?.aborted) return await stopped;
    const transfer = (async () => {
      const response = await fetch(url, {
        cache: "no-cache",
        signal: controller.signal,
      });
      if (!response.ok)
        throw Error(`Không tải được kho từ (HTTP ${response.status}).`);
      return await response.text();
    })();
    return await Promise.race([transfer, stopped]);
  } finally {
    clearTimeout(timer);
    if (abortListener) signal?.removeEventListener("abort", abortListener);
  }
}
