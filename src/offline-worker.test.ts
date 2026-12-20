import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import vm from "node:vm";
import { describe, expect, it, vi } from "vitest";

const scope = "https://example.test/jeongyeon/";
function worker() {
  const data = new Map<string, Response>();
  const legacy = new Map<string, Response>();
  const previous = new Map<string, Response>();
  const network = new Map<string, Response>();
  const held = new Map<string, Promise<Response>>();
  let failedWrite: ((url: string) => boolean) | undefined;
  const prefix = "jeongyeon-offline:%2Fjeongyeon%2F:";
  const stores = new Map<string, Map<string, Response>>([
    [`${prefix}v3`, data],
    [`${prefix}v2`, previous],
    [`${prefix}v1`, legacy],
  ]);
  const handlers: Record<string, (event: unknown) => void> = {};
  const clients: { id: string; url: string }[] = [];
  const key = (value: string | { url: string }) =>
    typeof value === "string" ? value : value.url;
  const cache = (data: Map<string, Response>) => ({
    async match(value: string | { url: string }) {
      return data.get(key(value))?.clone();
    },
    async put(value: string | { url: string }, response: Response) {
      if (failedWrite?.(key(value)))
        throw new Error("QuotaExceededError: injected cache write failure");
      // Browser Cache.put resolves after the response body has been consumed.
      await response.clone().arrayBuffer();
      data.set(key(value), response.clone());
    },
    async keys() {
      return [...data.keys()].map((url) => ({ url }));
    },
    async delete(value: string | { url: string }) {
      return data.delete(key(value));
    },
  });
  let online = true;
  const context = vm.createContext({
    URL,
    Response,
    Headers,
    TextDecoder,
    crypto,
    Uint8Array,
    Set,
    Error,
    setTimeout,
    clearTimeout,
    caches: {
      async open(name: string) {
        if (!stores.has(name)) stores.set(name, new Map());
        return cache(stores.get(name)!);
      },
      async keys() {
        return [...stores.keys()];
      },
      async delete(name: string) {
        return stores.delete(name);
      },
    },
    fetch: async (value: string | { url: string }) => {
      if (!online) throw Error("offline");
      const delayed = held.get(key(value));
      if (delayed) return (await delayed).clone();
      return (
        network.get(key(value))?.clone() || new Response("/* public asset */")
      );
    },
    self: {
      registration: { scope },
      addEventListener(name: string, handler: (event: unknown) => void) {
        handlers[name] = handler;
      },
      clients: {
        async matchAll() {
          return clients.map((client) => ({ ...client, postMessage() {} }));
        },
        async claim() {},
      },
    },
  });
  vm.runInContext(
    readFileSync(new URL("../public/sw.js", import.meta.url), "utf8"),
    context,
  );
  function beginRequest(
    url: string,
    headers: Record<string, string> = {},
    onlineRequest = false,
  ) {
    online = onlineRequest;
    let response: Promise<Response> | undefined;
    const pending: Promise<unknown>[] = [];
    handlers.fetch({
      clientId: "opening",
      resultingClientId: "opening",
      request: {
        method: "GET",
        mode: "navigate",
        url,
        headers: new Headers(headers),
      },
      respondWith(value: Promise<Response>) {
        response = value;
      },
      waitUntil(value: Promise<unknown>) {
        pending.push(value);
      },
    });
    return { response, background: () => Promise.all(pending) };
  }
  return {
    data,
    legacy,
    previous,
    network,
    stores,
    clients,
    failWrites(test?: (url: string) => boolean) {
      failedWrite = test;
    },
    async corpus(body: string, manifestBody = body) {
      context.corpus = new Response(body);
      context.manifest = manifestResponse(manifestBody);
      await vm.runInContext("cacheCorpus(corpus, manifest)", context);
    },
    async ready() {
      return vm.runInContext("isReady()", context);
    },
    async activate() {
      let pending: Promise<unknown> | undefined;
      handlers.activate({
        waitUntil(value: Promise<unknown>) {
          pending = value;
        },
      });
      await pending;
    },
    async shell(hash: string, replacing: string[] = []) {
      context.response = new Response(
        `<title>Jeongyeon</title><div id="root"></div><script src="./assets/index-${hash}.js"></script>`,
      );
      context.replacing = replacing;
      await vm.runInContext("cacheShell(response, replacing)", context);
    },
    beginRequest,
    async request(
      url: string,
      headers: Record<string, string> = {},
      onlineRequest = false,
    ) {
      const request = beginRequest(url, headers, onlineRequest);
      const response = await request.response;
      await request.background();
      return response;
    },
    hold(url: string) {
      let resolve!: (response: Response) => void;
      let reject!: (error: Error) => void;
      held.set(
        url,
        new Promise<Response>((yes, no) => {
          resolve = yes;
          reject = no;
        }),
      );
      return {
        resolve(response: Response) {
          held.delete(url);
          resolve(response);
        },
        reject(error = Error("late network failure")) {
          held.delete(url);
          reject(error);
        },
      };
    },
  };
}

const corpusURL = `${scope}data/vocabulary.txt`;
const manifestURL = `${scope}data/vocabulary-version.json`;
const oldBody = "id: old-01\nword: old\nmeaning_vi: cũ\n";
const newBody = "id: new-01\nword: new\nmeaning_vi: mới\n";
function manifestResponse(body: string) {
  return new Response(
    JSON.stringify({
      version: createHash("sha256").update(body).digest("hex"),
      entryCount: (body.match(/^id: /gm) || []).length,
      bytes: Buffer.byteLength(body),
    }),
  );
}
async function expectOfflinePair(w: ReturnType<typeof worker>, body: string) {
  expect(await (await w.request(corpusURL))?.text()).toBe(body);
  expect(await (await w.request(manifestURL))?.json()).toEqual(
    await manifestResponse(body).json(),
  );
  expect(await w.ready()).toBe(true);
}

describe("offline public navigation and asset retirement", () => {
  it("serves an offline UTM bookmark from the canonical shell without caching the query", async () => {
    const w = worker();
    await w.shell("aaaaaa");
    const response = await w.request(
      `${scope}?utm_source=bookmark&utm_campaign=review`,
    );
    expect(await response?.text()).toContain("Jeongyeon");
    expect([...w.data.keys()].some((url) => new URL(url).search)).toBe(false);
  });

  it.each([
    `${scope}?access_token=secret`,
    `${scope}?code=private-pkce-code`,
    `${scope}?utm_source=bookmark&account=private`,
    `${scope}?private-test=1`,
    `${scope}private-sync?utm_source=bookmark`,
    `https://other.test/?utm_source=bookmark`,
  ])(
    "does not intercept auth, private or out-of-scope navigation: %s",
    async (url) => {
      const w = worker();
      await w.shell("aaaaaa");
      expect(await w.request(url)).toBeUndefined();
    },
  );

  it("keeps authenticated and range requests out of the offline cache", async () => {
    const w = worker();
    await w.shell("aaaaaa");
    expect(
      await w.request(scope, { authorization: "Bearer private" }),
    ).toBeUndefined();
    expect(await w.request(scope, { range: "bytes=0-100" })).toBeUndefined();
  });

  it("retires obsolete hashes when no old app window still needs them", async () => {
    const w = worker();
    for (const hash of ["aaaaaa", "bbbbbb", "cccccc"]) await w.shell(hash);
    expect([...w.data.keys()].sort()).toEqual(
      [scope, `${scope}assets/index-cccccc.js`].sort(),
    );
  });

  it("preserves assets for another open app tab and prunes only after it closes", async () => {
    const w = worker();
    await w.shell("aaaaaa");
    w.clients.push({ id: "old", url: scope }, { id: "new", url: scope });
    await w.shell("bbbbbb", ["new"]);
    expect(w.data.has(`${scope}assets/index-aaaaaa.js`)).toBe(true);
    w.clients.splice(0, 1);
    await w.shell("bbbbbb", ["new"]);
    expect(w.data.has(`${scope}assets/index-aaaaaa.js`)).toBe(false);
    expect(w.data.has(`${scope}assets/index-bbbbbb.js`)).toBe(true);
  });
  it("keeps old-tab assets across a v1-to-v3 activation without migrating private responses or stale content", async () => {
    const w = worker();
    await w.shell("bbbbbb");
    w.legacy.set(
      `${scope}assets/index-aaaaaa.js`,
      new Response("old public script"),
    );
    w.legacy.set(
      `${scope}assets/private-aaaaaa.js?token=secret`,
      new Response("private"),
    );
    w.legacy.set(`${scope}data/vocabulary.txt`, new Response("stale corpus"));
    w.legacy.set(scope, new Response("stale shell"));
    w.clients.push({ id: "old", url: scope }, { id: "new", url: scope });
    await w.activate();
    expect(
      await (await w.request(`${scope}assets/index-aaaaaa.js`))?.text(),
    ).toBe("old public script");
    expect(w.data.has(`${scope}assets/private-aaaaaa.js?token=secret`)).toBe(
      false,
    );
    expect(w.data.has(`${scope}data/vocabulary.txt`)).toBe(false);
    expect(await w.data.get(scope)?.clone().text()).toContain(
      "index-bbbbbb.js",
    );
    await w.shell("bbbbbb", ["new"]);
    expect(w.data.has(`${scope}assets/index-aaaaaa.js`)).toBe(true);
    w.clients.splice(0, 1);
    await w.shell("bbbbbb", ["new"]);
    expect(w.data.has(`${scope}assets/index-aaaaaa.js`)).toBe(false);
  });
});

describe("atomic offline vocabulary updates", () => {
  it("publishes a verified body and manifest with one replacement write", async () => {
    const w = worker();
    await w.shell("aaaaaa");
    await w.corpus(oldBody);
    await expectOfflinePair(w, oldBody);
    // The old second-write failure is impossible: no separate manifest entry
    // is published. A healthy replacement exposes the complete new pair.
    w.failWrites((url) => url === manifestURL);
    await w.corpus(newBody);
    await expectOfflinePair(w, newBody);
    expect(w.data.has(manifestURL)).toBe(false);
  });

  it("keeps the complete last-good version when replacing the cache entry fails", async () => {
    const w = worker();
    await w.shell("aaaaaa");
    await w.corpus(oldBody);
    w.failWrites((url) => url === corpusURL);
    await expect(w.corpus(newBody)).rejects.toThrow("QuotaExceededError");
    await expectOfflinePair(w, oldBody);
  });

  it("does not claim first-time offline readiness after a failed cache write", async () => {
    const w = worker();
    await w.shell("aaaaaa");
    w.failWrites((url) => url === corpusURL);
    await expect(w.corpus(newBody)).rejects.toThrow("QuotaExceededError");
    expect(await w.ready()).toBe(false);
    expect((await w.request(corpusURL))?.type).toBe("error");
    expect((await w.request(manifestURL))?.type).toBe("error");
  });

  it.each([
    ["a mismatched body and manifest", newBody, oldBody],
    ["an incomplete body", newBody.slice(0, -1), newBody],
  ])(
    "retains the last-good version after %s",
    async (_, body, manifestBody) => {
      const w = worker();
      await w.shell("aaaaaa");
      await w.corpus(oldBody);
      await expect(w.corpus(body, manifestBody)).rejects.toThrow();
      await expectOfflinePair(w, oldBody);
    },
  );

  it("updates the offline pair after a successful verified network refresh", async () => {
    const w = worker();
    await w.shell("aaaaaa");
    await w.corpus(oldBody);
    w.network.set(corpusURL, new Response(newBody));
    w.network.set(manifestURL, manifestResponse(newBody));
    expect(await (await w.request(corpusURL, {}, true))?.text()).toBe(newBody);
    await expectOfflinePair(w, newBody);
  });

  it("retains the last-good pair when a network update has an unavailable manifest", async () => {
    const w = worker();
    await w.shell("aaaaaa");
    await w.corpus(oldBody);
    w.network.set(corpusURL, new Response(newBody));
    w.network.set(manifestURL, new Response("unavailable", { status: 503 }));
    expect(await (await w.request(corpusURL, {}, true))?.text()).toBe(newBody);
    await expectOfflinePair(w, oldBody);
  });

  it("migrates only a verified complete v2 pair into the atomic entry", async () => {
    const w = worker();
    await w.shell("aaaaaa");
    w.previous.set(corpusURL, new Response(oldBody));
    w.previous.set(manifestURL, manifestResponse(oldBody));
    await w.activate();
    expect(w.data.has(corpusURL)).toBe(true);
    expect(w.data.has(manifestURL)).toBe(false);
    expect(w.stores.has("jeongyeon-offline:%2Fjeongyeon%2F:v2")).toBe(false);
    await expectOfflinePair(w, oldBody);
  });

  it("keeps a verified v2 pair usable if quota blocks migration while offline", async () => {
    const w = worker();
    await w.shell("aaaaaa");
    w.previous.set(corpusURL, new Response(oldBody));
    w.previous.set(manifestURL, manifestResponse(oldBody));
    w.failWrites((url) => url === corpusURL);
    await w.activate();
    expect(w.stores.has("jeongyeon-offline:%2Fjeongyeon%2F:v2")).toBe(true);
    await expectOfflinePair(w, oldBody);
  });

  it("does not modify the v2 pair while an old app tab can still use it", async () => {
    const w = worker();
    await w.shell("aaaaaa");
    w.previous.set(corpusURL, new Response(oldBody));
    w.previous.set(manifestURL, manifestResponse(oldBody));
    w.clients.push({ id: "old", url: scope });
    await w.activate();
    await w.corpus(newBody);
    await expectOfflinePair(w, newBody);
    expect(w.stores.has("jeongyeon-offline:%2Fjeongyeon%2F:v2")).toBe(true);
    expect(await w.previous.get(corpusURL)?.clone().text()).toBe(oldBody);
    expect(await w.previous.get(manifestURL)?.clone().json()).toEqual(
      await manifestResponse(oldBody).json(),
    );
  });

  it("rejects a partial or mismatched old pair instead of claiming readiness", async () => {
    const w = worker();
    await w.shell("aaaaaa");
    w.previous.set(corpusURL, new Response(newBody));
    w.previous.set(manifestURL, manifestResponse(oldBody));
    await w.activate();
    expect(await w.ready()).toBe(false);
    expect(w.data.has(corpusURL)).toBe(false);
    expect((await w.request(corpusURL))?.type).toBe("error");
  });
});

describe("bounded network waits with a verified offline cache", () => {
  const html = (hash: string) =>
    `<title>Jeongyeon</title><div id="root"></div><script src="./assets/index-${hash}.js"></script>`;

  it.each([scope, `${scope}?utm_source=bookmark`])(
    "opens the cached shell while navigation hangs: %s",
    async (url) => {
      vi.useFakeTimers();
      try {
        const w = worker();
        await w.shell("aaaaaa");
        await w.corpus(oldBody);
        w.clients.push({ id: "opening", url: scope });
        const held = w.hold(url);
        const request = w.beginRequest(url, {}, true);
        await vi.advanceTimersByTimeAsync(3001);
        expect(await (await request.response)?.text()).toContain(
          "index-aaaaaa.js",
        );
        expect(await w.ready()).toBe(true);
        held.resolve(new Response(html("bbbbbb")));
        await request.background();
        expect(await w.data.get(scope)?.clone().text()).toContain(
          "index-bbbbbb.js",
        );
        expect(w.data.has(`${scope}assets/index-aaaaaa.js`)).toBe(true);
        expect(w.data.has(`${scope}assets/index-bbbbbb.js`)).toBe(true);
        expect([...w.data.keys()].some((value) => new URL(value).search)).toBe(
          false,
        );
      } finally {
        vi.useRealTimers();
      }
    },
  );

  it("also falls back when headers arrived but the HTML body is stalled", async () => {
    vi.useFakeTimers();
    try {
      const w = worker();
      await w.shell("aaaaaa");
      w.clients.push({ id: "opening", url: scope });
      let body!: ReadableStreamDefaultController<Uint8Array>;
      const text = html("bbbbbb");
      w.network.set(
        scope,
        new Response(
          new ReadableStream<Uint8Array>({
            start(controller) {
              body = controller;
              body.enqueue(new TextEncoder().encode(text.slice(0, 20)));
            },
          }),
          { headers: { "content-type": "text/html" } },
        ),
      );
      const request = w.beginRequest(scope, {}, true);
      await vi.advanceTimersByTimeAsync(3001);
      expect(await (await request.response)?.text()).toContain(
        "index-aaaaaa.js",
      );
      body.enqueue(new TextEncoder().encode(text.slice(20)));
      body.close();
      await request.background();
      expect(await w.data.get(scope)?.clone().text()).toContain(
        "index-bbbbbb.js",
      );
      expect(w.data.has(`${scope}assets/index-aaaaaa.js`)).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });

  it("keeps the old complete shell when new HTML is quick but its new bundle hangs", async () => {
    vi.useFakeTimers();
    try {
      const w = worker();
      await w.shell("aaaaaa");
      await w.corpus(oldBody);
      // Even before a new window appears in client enumeration, preparation
      // cannot retire assets belonging to the cached foreground response.
      w.network.set(scope, new Response(html("bbbbbb")));
      const bundle = w.hold(`${scope}assets/index-bbbbbb.js`);
      const request = w.beginRequest(scope, {}, true);
      await vi.advanceTimersByTimeAsync(3001);
      expect(await (await request.response)?.text()).toContain(
        "index-aaaaaa.js",
      );
      expect(await w.data.get(scope)?.clone().text()).toContain(
        "index-aaaaaa.js",
      );
      expect(await w.ready()).toBe(true);
      bundle.resolve(new Response("/* completed new bundle */"));
      await request.background();
      expect(await w.data.get(scope)?.clone().text()).toContain(
        "index-bbbbbb.js",
      );
      expect(w.data.has(`${scope}assets/index-aaaaaa.js`)).toBe(true);
      expect(w.data.has(`${scope}assets/index-bbbbbb.js`)).toBe(true);
      expect(await w.ready()).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });

  it("does not publish new HTML before its bundle body finishes caching", async () => {
    vi.useFakeTimers();
    try {
      const w = worker();
      await w.shell("aaaaaa");
      w.network.set(scope, new Response(html("bbbbbb")));
      let body!: ReadableStreamDefaultController<Uint8Array>;
      w.network.set(
        `${scope}assets/index-bbbbbb.js`,
        new Response(
          new ReadableStream<Uint8Array>({
            start(controller) {
              body = controller;
              controller.enqueue(new TextEncoder().encode("/* part"));
            },
          }),
        ),
      );
      const request = w.beginRequest(scope, {}, true);
      await vi.advanceTimersByTimeAsync(3001);
      expect(await (await request.response)?.text()).toContain(
        "index-aaaaaa.js",
      );
      expect(await w.data.get(scope)?.clone().text()).toContain(
        "index-aaaaaa.js",
      );
      body.close();
      await request.background();
      expect(await w.data.get(scope)?.clone().text()).toContain(
        "index-bbbbbb.js",
      );
      expect(w.data.has(`${scope}assets/index-aaaaaa.js`)).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });

  it("offers the bounded retry page when an uncached shell's new dependency never arrives", async () => {
    vi.useFakeTimers();
    try {
      const w = worker();
      w.network.set(scope, new Response(html("bbbbbb")));
      const bundle = w.hold(`${scope}assets/index-bbbbbb.js`);
      const request = w.beginRequest(scope, {}, true);
      await vi.advanceTimersByTimeAsync(10001);
      expect((await request.response)?.status).toBe(503);
      expect(w.data.has(scope)).toBe(false);
      bundle.reject();
      await request.background();
    } finally {
      vi.useRealTimers();
    }
  });

  it("keeps the matching cached vocabulary pair during a stall and atomically publishes a late valid update", async () => {
    vi.useFakeTimers();
    try {
      const w = worker();
      await w.shell("aaaaaa");
      await w.corpus(oldBody);
      const corpus = w.hold(corpusURL),
        manifest = w.hold(manifestURL);
      const bodyRequest = w.beginRequest(corpusURL, {}, true);
      const manifestRequest = w.beginRequest(manifestURL, {}, true);
      await vi.advanceTimersByTimeAsync(3001);
      expect(await (await bodyRequest.response)?.text()).toBe(oldBody);
      expect(await (await manifestRequest.response)?.json()).toEqual(
        await manifestResponse(oldBody).json(),
      );
      manifest.resolve(manifestResponse(newBody));
      w.network.set(manifestURL, manifestResponse(newBody));
      corpus.resolve(new Response(newBody));
      await Promise.all([
        bodyRequest.background(),
        manifestRequest.background(),
      ]);
      await expectOfflinePair(w, newBody);
    } finally {
      vi.useRealTimers();
    }
  });

  it("retains the previous pair when a late body and manifest do not match", async () => {
    vi.useFakeTimers();
    try {
      const w = worker();
      await w.shell("aaaaaa");
      await w.corpus(oldBody);
      const held = w.hold(corpusURL);
      w.network.set(manifestURL, manifestResponse(oldBody));
      const request = w.beginRequest(corpusURL, {}, true);
      await vi.advanceTimersByTimeAsync(3001);
      expect(await (await request.response)?.text()).toBe(oldBody);
      held.resolve(new Response(newBody));
      await request.background();
      await expectOfflinePair(w, oldBody);
    } finally {
      vi.useRealTimers();
    }
  });

  it("does not publish a partial vocabulary body even after its headers arrive", async () => {
    vi.useFakeTimers();
    try {
      const w = worker();
      await w.shell("aaaaaa");
      await w.corpus(oldBody);
      let body!: ReadableStreamDefaultController<Uint8Array>;
      w.network.set(
        corpusURL,
        new Response(
          new ReadableStream<Uint8Array>({
            start(controller) {
              body = controller;
              body.enqueue(new TextEncoder().encode(newBody.slice(0, 10)));
            },
          }),
        ),
      );
      w.network.set(manifestURL, manifestResponse(newBody));
      const request = w.beginRequest(corpusURL, {}, true);
      await vi.advanceTimersByTimeAsync(3001);
      expect(await (await request.response)?.text()).toBe(oldBody);
      expect(await w.data.get(corpusURL)?.clone().text()).toBe(oldBody);
      body.error(Error("connection dropped after partial response"));
      await expect(request.background()).resolves.toEqual([undefined]);
      await expectOfflinePair(w, oldBody);
    } finally {
      vi.useRealTimers();
    }
  });

  it("returns a bounded network error for uncached vocabulary without storing incomplete data", async () => {
    vi.useFakeTimers();
    try {
      const w = worker();
      const held = w.hold(corpusURL);
      const request = w.beginRequest(corpusURL, {}, true);
      await vi.advanceTimersByTimeAsync(10001);
      expect((await request.response)?.type).toBe("error");
      expect(w.data.has(corpusURL)).toBe(false);
      expect(await w.ready()).toBe(false);
      held.reject();
      await request.background();
    } finally {
      vi.useRealTimers();
    }
  });

  it("handles a rejected late response without losing the cached shell or leaving a rejected background job", async () => {
    vi.useFakeTimers();
    try {
      const w = worker();
      await w.shell("aaaaaa");
      const held = w.hold(scope);
      const request = w.beginRequest(scope, {}, true);
      await vi.advanceTimersByTimeAsync(3001);
      expect(await (await request.response)?.text()).toContain(
        "index-aaaaaa.js",
      );
      held.reject();
      await expect(request.background()).resolves.toEqual([undefined]);
      expect(await w.data.get(scope)?.clone().text()).toContain(
        "index-aaaaaa.js",
      );
    } finally {
      vi.useRealTimers();
    }
  });

  it("still retires replaced assets after an ordinary prompt network navigation", async () => {
    const w = worker();
    await w.shell("aaaaaa");
    w.clients.push({ id: "opening", url: scope });
    w.network.set(scope, new Response(html("bbbbbb")));
    const request = w.beginRequest(scope, {}, true);
    expect(await (await request.response)?.text()).toContain("index-bbbbbb.js");
    await request.background();
    expect(w.data.has(`${scope}assets/index-aaaaaa.js`)).toBe(false);
    expect(w.data.has(`${scope}assets/index-bbbbbb.js`)).toBe(true);
  });

  it("returns a bounded retry page when there is no valid cached shell, without claiming readiness", async () => {
    vi.useFakeTimers();
    try {
      const w = worker();
      const held = w.hold(scope);
      const request = w.beginRequest(scope, {}, true);
      await vi.advanceTimersByTimeAsync(10001);
      const response = await request.response;
      expect(response?.status).toBe(503);
      expect(await response?.text()).toContain("Thử tải lại");
      expect(w.data.has(scope)).toBe(false);
      expect(await w.ready()).toBe(false);
      held.reject();
      await request.background();
    } finally {
      vi.useRealTimers();
    }
  });

  it("precaches lazy JS/CSS chunks declared in jeongyeon-assets meta tag atomically", async () => {
    const w = worker();
    const lazyJs = `${scope}assets/grammar-cccccc.js`;
    const lazyCss = `${scope}assets/grammar-cccccc.css`;
    w.network.set(
      `${scope}assets/index-dddddd.js`,
      new Response("console.log('entry');", {
        headers: { "content-type": "application/javascript" },
      }),
    );
    w.network.set(
      lazyJs,
      new Response("export const grammar = [];", {
        headers: { "content-type": "application/javascript" },
      }),
    );
    w.network.set(
      lazyCss,
      new Response(".grammar {}", {
        headers: { "content-type": "text/css" },
      }),
    );
    const metaHtml = `<!doctype html><html><head><title>Jeongyeon</title><meta name="jeongyeon-assets" content="./assets/index-dddddd.js,./assets/grammar-cccccc.js,./assets/grammar-cccccc.css,https://evil.example/x.js" /></head><body><div id="root"></div><script type="module" src="./assets/index-dddddd.js"></script></body></html>`;
    w.network.set(scope, new Response(metaHtml));
    const request = w.beginRequest(scope, {}, true);
    await request.response;
    await request.background();
    expect(w.data.has(`${scope}assets/index-dddddd.js`)).toBe(true);
    expect(w.data.has(lazyJs)).toBe(true);
    expect(w.data.has(lazyCss)).toBe(true);
    expect(w.data.has("https://evil.example/x.js")).toBe(false);
  });

  it("skips redundant legacy .woff font precaching when .woff2 is present in CSS (C-01)", async () => {
    const w = worker();
    const cssUrl = `${scope}assets/index-eeeeee.css`;
    const woff2Url = `${scope}assets/be-vietnam-pro-400-abcdef.woff2`;
    const woffUrl = `${scope}assets/be-vietnam-pro-400-abcdef.woff`;
    w.network.set(
      `${scope}assets/index-eeeeee.js`,
      new Response("console.log('entry');", {
        headers: { "content-type": "application/javascript" },
      }),
    );
    w.network.set(
      cssUrl,
      new Response(
        `@font-face { src: url(./be-vietnam-pro-400-abcdef.woff2) format('woff2'), url(./be-vietnam-pro-400-abcdef.woff) format('woff'); }`,
        { headers: { "content-type": "text/css" } },
      ),
    );
    w.network.set(woff2Url, new Response("woff2-bytes"));
    w.network.set(woffUrl, new Response("woff-bytes"));
    const html = `<!doctype html><html><head><title>Jeongyeon</title><link rel="stylesheet" href="./assets/index-eeeeee.css" /></head><body><div id="root"></div><script type="module" src="./assets/index-eeeeee.js"></script></body></html>`;
    w.network.set(scope, new Response(html));
    const request = w.beginRequest(scope, {}, true);
    await request.response;
    await request.background();
    expect(w.data.has(woff2Url)).toBe(true);
    expect(w.data.has(woffUrl)).toBe(false);
  });
});
