/* Jeongyeon offline shell. Learner records stay in IndexedDB, never here. */
const scope = new URL(self.registration.scope);
const prefix = `jeongyeon-offline:${encodeURIComponent(scope.pathname)}:`;
const cacheName = `${prefix}v3`;
const previousCacheName = `${prefix}v2`;
const corpusManifestHeader = "x-jeongyeon-vocabulary-manifest";
const shellURL = scope.href;
const corpusURL = new URL("data/vocabulary.txt", scope).href;
const manifestURL = new URL("data/vocabulary-version.json", scope).href;
// A connected socket is not proof that the public server will answer. Keep
// cached study available even when a mobile connection stalls instead of failing.
const cachedNetworkWaitMs = 3000;
const uncachedNetworkWaitMs = 10000;

function assetURL(value, base = scope) {
  try {
    const url = new URL(value, base);
    return url.origin === scope.origin &&
      !url.search &&
      !url.hash &&
      url.pathname.startsWith(`${scope.pathname}assets/`) &&
      /-[a-z0-9_-]{6,}\.(?:js|css|woff2?|ttf|otf|png|jpe?g|webp|avif|svg|ico)$/i.test(
        url.pathname,
      )
      ? url.href
      : null;
  } catch {
    return null;
  }
}
function shellAssets(html) {
  const urls = new Set();
  for (const match of html.matchAll(
    /\b(?:src|href)\s*=\s*["']([^"']+)["']/gi,
  )) {
    const url = assetURL(match[1]);
    if (url) urls.add(url);
  }
  for (const match of html.matchAll(
    /<meta\b[^>]*\bname\s*=\s*["']jeongyeon-assets["'][^>]*>/gi,
  )) {
    const content = match[0].match(/\bcontent\s*=\s*["']([^"']+)["']/i)?.[1];
    if (!content) continue;
    for (const item of content.split(",")) {
      const url = assetURL(item.trim());
      if (url) urls.add(url);
    }
  }
  return [...urls];
}
function cssAssets(css, base) {
  const urls = new Set();
  for (const match of css.matchAll(/url\(\s*["']?([^\s"')]+)["']?\s*\)/gi)) {
    const url = assetURL(match[1], base);
    if (url) urls.add(url);
  }
  const list = [...urls];
  // Every browser with Service Worker support decodes WOFF2; skip legacy .woff
  // duplicates when .woff2 is already declared so mobile precache stays lean.
  const hasWoff2 = list.some((url) => url.endsWith(".woff2"));
  return hasWoff2 ? list.filter((url) => !url.endsWith(".woff")) : list;
}
function publicFetch(url) {
  return fetch(url, {
    cache: "no-store",
    credentials: "omit",
    referrerPolicy: "no-referrer",
  });
}
function usable(response) {
  return response.ok && response.type !== "opaque";
}
async function readManifest(response) {
  if (!usable(response)) throw Error("Vocabulary manifest unavailable");
  const data = await response.clone().json();
  if (
    !/^[a-f0-9]{64}$/.test(data.version) ||
    !Number.isInteger(data.entryCount) ||
    data.entryCount < 1 ||
    !Number.isInteger(data.bytes) ||
    data.bytes < 1 ||
    data.bytes > 32 * 1024 * 1024
  )
    throw Error("Invalid vocabulary manifest");
  return data;
}
async function verifyCorpus(corpus, manifest) {
  if (!usable(corpus)) throw Error("Vocabulary unavailable");
  const bytes = await corpus.clone().arrayBuffer();
  if (bytes.byteLength !== manifest.bytes) throw Error("Incomplete vocabulary");
  const hash = Array.from(
    new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)),
    (b) => b.toString(16).padStart(2, "0"),
  ).join("");
  if (
    hash !== manifest.version ||
    (new TextDecoder().decode(bytes).match(/^id: /gm) || []).length !==
      manifest.entryCount
  )
    throw Error("Vocabulary version mismatch");
}

// Cache assets before the matching HTML, so an interrupted update can still
// reload the previous shell. Only same-origin assets inside this app's scope.
let shellWork = Promise.resolve();
function cacheShell(response, replacingClients = [], preserveAssets = false) {
  // Concurrent navigations must not prune each other's in-progress assets.
  const pending = shellWork.then(() =>
    storeShell(response, replacingClients, preserveAssets),
  );
  shellWork = pending.catch(() => {});
  return pending;
}
async function storeShell(response, replacingClients, preserveAssets) {
  if (!usable(response)) throw Error("Application unavailable");
  const html = await response.clone().text();
  if (!html.includes("Jeongyeon") || !/id=["']root["']/.test(html))
    throw Error("Invalid application shell");
  const assets = shellAssets(html);
  if (!assets.some((url) => url.endsWith(".js")))
    throw Error("Application JavaScript missing");
  const cache = await caches.open(cacheName);
  const pending = [...assets];
  const visited = new Set();
  const maxConcurrent = 4;
  while (pending.length) {
    const batch = [];
    while (pending.length && batch.length < maxConcurrent) {
      const url = pending.shift();
      if (!visited.has(url)) {
        visited.add(url);
        batch.push(url);
      }
    }
    if (!batch.length) continue;
    await Promise.all(
      batch.map(async (url) => {
        let asset = await cache.match(url);
        if (!asset) asset = await publicFetch(url);
        if (!usable(asset)) throw Error("Application asset unavailable");
        if (url.endsWith(".css"))
          pending.push(...cssAssets(await asset.clone().text(), url));
        await cache.put(url, asset);
      }),
    );
  }
  await cache.put(shellURL, response);
  // Preparing a possible replacement is not proof that the foreground chose
  // it. In particular a deadline may still serve the old cached document.
  if (preserveAssets) return;
  // An old tab can still request a lazy asset after a new shell is published.
  // Only prune when every app window is the document this navigation replaces,
  // or when no app windows remain (installation). Never touch learner storage.
  try {
    const clients = await self.clients.matchAll({
      includeUncontrolled: true,
      type: "window",
    });
    const otherApp = clients.some((client) => {
      const url = new URL(client.url);
      return (
        url.origin === scope.origin &&
        url.pathname.startsWith(scope.pathname) &&
        !replacingClients.includes(client.id)
      );
    });
    if (!otherApp)
      for (const request of await cache.keys()) {
        const url = assetURL(request.url);
        if (url && !visited.has(url)) await cache.delete(request);
      }
  } catch {
    // Retain assets when client enumeration is unavailable or races a window.
  }
}
async function cacheCorpus(corpusResponse, manifestResponse) {
  const manifest = await readManifest(manifestResponse);
  await verifyCorpus(corpusResponse, manifest);
  const cache = await caches.open(cacheName);
  // One Cache.put publishes the body and its verified version atomically. A
  // rejected replacement leaves the previous complete response available.
  // Keep a new cache namespace so installing this worker cannot modify the
  // separate body/manifest pair still used by an older active worker.
  const headers = new Headers({
    "content-type": "text/plain; charset=utf-8",
    [corpusManifestHeader]: JSON.stringify({
      version: manifest.version,
      entryCount: manifest.entryCount,
      bytes: manifest.bytes,
    }),
  });
  await cache.put(corpusURL, new Response(corpusResponse.body, { headers }));
}
async function cachedVocabulary() {
  const corpus = await (await caches.open(cacheName)).match(corpusURL);
  const metadata = corpus?.headers.get(corpusManifestHeader);
  if (metadata) {
    const manifest = new Response(metadata, {
      headers: { "content-type": "application/json" },
    });
    // The body was verified before the atomic cache write. Reject malformed
    // metadata rather than returning an unrelated, separately cached manifest.
    await readManifest(manifest);
    return { corpus, manifest, legacy: false };
  }
  // A previously installed v2 worker stored two entries. Read them only after
  // verifying they still form one complete version; never trust a partial pair.
  // This also preserves offline access if quota prevents the v3 migration.
  if (!(await caches.keys()).includes(previousCacheName)) return null;
  const previous = await caches.open(previousCacheName);
  const [oldCorpus, oldManifest] = await Promise.all([
    previous.match(corpusURL),
    previous.match(manifestURL),
  ]);
  if (!oldCorpus || !oldManifest) return null;
  try {
    await verifyCorpus(oldCorpus, await readManifest(oldManifest));
    return { corpus: oldCorpus, manifest: oldManifest, legacy: true };
  } catch {
    return null;
  }
}
async function prepare() {
  const [shell, corpus, manifest] = await Promise.all([
    publicFetch(shellURL),
    publicFetch(corpusURL),
    publicFetch(manifestURL),
  ]);
  await cacheShell(shell);
  await cacheCorpus(corpus, manifest);
}
async function isReady() {
  try {
    const cache = await caches.open(cacheName);
    const [shell, vocabulary] = await Promise.all([
      cache.match(shellURL),
      cachedVocabulary(),
    ]);
    if (!shell || !vocabulary) return false;
    await verifyCorpus(
      vocabulary.corpus,
      await readManifest(vocabulary.manifest),
    );
    const pending = shellAssets(await shell.text());
    const seen = new Set();
    while (pending.length) {
      const url = pending.shift();
      if (seen.has(url)) continue;
      seen.add(url);
      const response = await cache.match(url);
      if (!response) return false;
      if (url.endsWith(".css"))
        pending.push(...cssAssets(await response.text(), url));
    }
    return true;
  } catch {
    return false;
  }
}
async function notify(target) {
  const message = {
    type: "jeongyeon-offline-status",
    available: await isReady(),
  };
  if (target) target.postMessage(message);
  else
    for (const client of await self.clients.matchAll({
      includeUncontrolled: true,
    }))
      if (client.url.startsWith(scope.href)) client.postMessage(message);
}

self.addEventListener("install", (event) => {
  event.waitUntil(prepare());
  // Wait for old tabs to close. Never silently replace an active application.
});
self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const current = await caches.open(cacheName);
      let retainPrevious = false;
      const vocabulary = await cachedVocabulary();
      if (vocabulary?.legacy)
        try {
          await cacheCorpus(vocabulary.corpus, vocabulary.manifest);
        } catch {
          retainPrevious = true;
        }
      // Keep the old worker's pair while any app window could still be using
      // it, including an uncontrolled tab racing activation.
      try {
        retainPrevious ||= (
          await self.clients.matchAll({
            includeUncontrolled: true,
            type: "window",
          })
        ).some((client) => {
          const url = new URL(client.url);
          return (
            url.origin === scope.origin &&
            url.pathname.startsWith(scope.pathname)
          );
        });
      } catch {
        retainPrevious = true;
      }
      for (const key of await caches.keys()) {
        if (!key.startsWith(prefix) || key === cacheName) continue;
        // Normally activation waits for old controlled tabs to close. Retain
        // their public hashed assets as well for uncontrolled-window races.
        // The corpus migration above is separately verified. This loop only
        // copies public hashed assets, never old HTML or private requests.
        const old = await caches.open(key);
        for (const request of await old.keys()) {
          const url = assetURL(request.url);
          if (!url || (await current.match(url))) continue;
          const response = await old.match(request);
          if (response && usable(response)) await current.put(url, response);
        }
        if (key !== previousCacheName || !retainPrevious)
          await caches.delete(key);
      }
      await self.clients.claim();
      await notify();
    })(),
  );
});
self.addEventListener("message", (event) => {
  if (event.data?.type === "jeongyeon-offline-status")
    event.waitUntil(notify(event.source));
});

async function cachedOrError(url) {
  if (url === corpusURL || url === manifestURL) {
    try {
      const vocabulary = await cachedVocabulary();
      return vocabulary
        ? url === corpusURL
          ? vocabulary.corpus
          : vocabulary.manifest
        : Response.error();
    } catch {
      return Response.error();
    }
  }
  const cached = await (await caches.open(cacheName)).match(url);
  return cached || Response.error();
}
// Navigation and vocabulary are known public responses. Wait for the
// complete body as well as its headers: a server can send 200 then stall mid-body.
// The late request may still refresh the cache, but never holds the page open.
async function completePublicResponse(request) {
  try {
    const response = await fetch(request);
    if (!usable(response)) return response;
    const body = await response.arrayBuffer();
    const headers = new Headers(response.headers);
    // fetch has already decoded transfer compression; the synthetic response
    // carries decoded bytes and must not retain a compressed length/encoding.
    headers.delete("content-encoding");
    headers.delete("content-length");
    return new Response(body, {
      status: response.status,
      statusText: response.statusText,
      headers,
    });
  } catch {
    // Cache reads (notably verified v2 migration) may await crypto/IO before
    // attaching their deadline. Consume a fast network rejection immediately.
    return Response.error();
  }
}
async function withinNetworkWait(pending, milliseconds) {
  let timer;
  try {
    return await Promise.race([
      pending.catch(() => null),
      new Promise((resolve) => {
        timer = setTimeout(() => resolve(null), milliseconds);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}
function unavailableShell() {
  // Do not store this as the application or claim offline readiness. This path
  // is only for an active worker whose cache is absent/evicted or incomplete.
  return new Response(
    '<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Jeongyeon — Chưa tải được ứng dụng</title><body style="font-family:system-ui;max-width:36rem;margin:12vh auto;padding:1.5rem;line-height:1.7"><h1>Chưa tải được Jeongyeon</h1><p>Kết nối đang phản hồi chậm và trình duyệt chưa có bản ứng dụng ngoại tuyến hợp lệ. Hãy kiểm tra mạng rồi tải lại trang. Bạn có thể tải lại mà không cần xóa dữ liệu trình duyệt.</p><button style="font:inherit;padding:.65rem 1rem" onclick="location.reload()">Thử tải lại</button></body></html>',
    {
      status: 503,
      headers: {
        "content-type": "text/html; charset=utf-8",
        "cache-control": "no-store",
      },
    },
  );
}
async function chooseNetworkOrCache(network, cached, unavailable) {
  const previous = await cached.catch(() => Response.error());
  const response = await withinNetworkWait(
    network,
    usable(previous) ? cachedNetworkWaitMs : uncachedNetworkWaitMs,
  );
  if (response && usable(response)) return response;
  return usable(previous) ? previous : unavailable();
}
async function htmlFirst(request, event) {
  const network = completePublicResponse(request)
    .then(async (response) => {
      if (!usable(response)) return response;
      // A quick HTML response can reference a large new bundle that stalls.
      // Only offer that document after all matching dependencies are cached;
      // the same deadline can otherwise fall back to the complete old shell.
      await cacheShell(response.clone(), [], true);
      return response;
    })
    .catch(() => Response.error());
  // Clone before the foreground response can be consumed by the navigation.
  const background = network.then((response) =>
    usable(response) ? response.clone() : null,
  );
  const selected = chooseNetworkOrCache(
    network,
    cachedOrError(shellURL),
    unavailableShell,
  );
  event.waitUntil(
    Promise.all([background, selected, network])
      .then(([response, foreground, incoming]) => {
        if (!response) return;
        // When the timeout served the OLD shell, that new document still needs
        // its old lazy assets. A late refresh must not retire those assets as if
        // this client had navigated to the new network shell.
        if (foreground !== incoming) return;
        // Publication above retained every old asset. Retire replaced assets
        // only after this navigation actually chose the fully prepared shell.
        return cacheShell(
          response,
          [event.clientId, event.resultingClientId].filter(Boolean),
        );
      })
      .catch(() => {}),
  );
  return selected;
}
async function vocabularyFirst(request, event) {
  const network = completePublicResponse(request);
  if (request.url === corpusURL) {
    const background = network.then((response) =>
      usable(response) ? response.clone() : null,
    );
    event.waitUntil(
      background
        .then((response) => {
          if (!response) return;
          return (
            publicFetch(manifestURL)
              .then((manifest) => cacheCorpus(response, manifest))
              // A failed/interrupted update keeps the previous atomic pair. Never
              // publish a manifest independently or a partially downloaded corpus.
              .then(
                () => notify(),
                () => notify(),
              )
          );
        })
        .catch(() => {}),
    );
  }
  return chooseNetworkOrCache(network, cachedOrError(request.url), () =>
    Response.error(),
  );
}
async function assetFirst(request) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(request.url);
  if (cached) return cached;
  const response = await fetch(request);
  if (usable(response)) await cache.put(request.url, response.clone());
  return response;
}
self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (
    request.method !== "GET" ||
    request.headers.has("authorization") ||
    request.headers.has("range")
  )
    return;
  const url = new URL(request.url);
  if (url.origin !== scope.origin) return;
  // Only harmless public bookmark parameters may use the canonical app shell.
  // Auth callbacks and unknown/private query strings still bypass this worker.
  const publicNavigationQuery = [...url.searchParams.keys()].every((key) =>
    /^utm_(?:source|medium|campaign|term|content|id)$/i.test(key),
  );
  if (
    request.mode === "navigate" &&
    publicNavigationQuery &&
    (url.pathname === scope.pathname ||
      url.pathname === new URL("index.html", scope).pathname)
  )
    event.respondWith(htmlFirst(request, event));
  else if (!url.search && (url.href === corpusURL || url.href === manifestURL))
    event.respondWith(vocabularyFirst(request, event));
  else if (assetURL(url.href)) event.respondWith(assetFirst(request));
});
