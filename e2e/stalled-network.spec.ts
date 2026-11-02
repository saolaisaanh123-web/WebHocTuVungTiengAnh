import { createHash } from "node:crypto";
import { createServer, type ServerResponse } from "node:http";
import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";

const oldBody = "id: retained-01\nword: retained\nmeaning_vi: giữ lại\n";
const newBody = "id: changed-01\nword: changed\nmeaning_vi: thay đổi\n";
const metadata = (body: string) => ({
  version: createHash("sha256").update(body).digest("hex"),
  entryCount: 1,
  bytes: Buffer.byteLength(body),
});

async function offlineReady(page: Page) {
  return page.evaluate(async () => {
    const registration = await navigator.serviceWorker.ready;
    return new Promise<boolean>((resolve) => {
      const listen = (event: MessageEvent) => {
        if (event.data?.type !== "jeongyeon-offline-status") return;
        navigator.serviceWorker.removeEventListener("message", listen);
        resolve(event.data.available === true);
      };
      navigator.serviceWorker.addEventListener("message", listen);
      registration.active!.postMessage({ type: "jeongyeon-offline-status" });
    });
  });
}

for (const prefix of ["/", "/pages-test/"]) {
  test(`a cached ${prefix} app opens through a stalled connection and a late refresh keeps its assets and vocabulary pair`, async ({
    browser,
  }) => {
    let version = "aaaaaa";
    let stallHTML = false,
      stallVocabulary = false;
    const heldHTML: ServerResponse[] = [],
      heldCorpus: ServerResponse[] = [],
      heldManifest: ServerResponse[] = [];
    const html = (hash: string) =>
      `<!doctype html><html lang="vi"><meta charset="utf-8"><title>Jeongyeon</title><div id="root">Đang mở</div><script src="./assets/index-${hash}.js"></script></html>`;
    const finish = (response: ServerResponse, body: string, type: string) => {
      response.writeHead(200, {
        "content-type": type,
        "cache-control": "no-store",
      });
      response.end(body);
    };
    const server = createServer((request, response) => {
      const path = new URL(request.url!, "http://fixture.test").pathname;
      if (path === prefix || path === `${prefix}index.html`) {
        if (stallHTML) {
          heldHTML.push(response);
          return;
        }
        finish(response, html(version), "text/html;charset=utf-8");
      } else if (path === `${prefix}sw.js`) {
        response.setHeader("service-worker-allowed", prefix);
        finish(
          response,
          readFileSync("public/sw.js", "utf8"),
          "application/javascript",
        );
      } else if (path.startsWith(`${prefix}assets/index-`)) {
        const hash = path.endsWith("bbbbbb.js") ? "bbbbbb" : "aaaaaa";
        finish(
          response,
          `window.fixtureVersion=${JSON.stringify(hash)}; document.querySelector('#root').textContent='Jeongyeon '+window.fixtureVersion; navigator.serviceWorker.register('./sw.js');`,
          "application/javascript",
        );
      } else if (path === `${prefix}data/vocabulary.txt`) {
        if (stallVocabulary) {
          heldCorpus.push(response);
          return;
        }
        finish(response, oldBody, "text/plain;charset=utf-8");
      } else if (path === `${prefix}data/vocabulary-version.json`) {
        if (stallVocabulary) {
          heldManifest.push(response);
          return;
        }
        finish(response, JSON.stringify(metadata(oldBody)), "application/json");
      } else {
        response.writeHead(404);
        response.end();
      }
    });
    await new Promise<void>((resolve) =>
      server.listen(0, "127.0.0.1", resolve),
    );
    const port = (server.address() as { port: number }).port;
    const url = `http://127.0.0.1:${port}${prefix}`;
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
    });
    try {
      const first = await context.newPage();
      await first.goto(url);
      await expect(first.locator("#root")).toHaveText("Jeongyeon aaaaaa");
      await first.waitForFunction(() => !!navigator.serviceWorker.controller);
      expect(await offlineReady(first)).toBe(true);
      await first.evaluate(async () => {
        const open = indexedDB.open("jeongyeon-network-regression", 1);
        open.onupgradeneeded = () => open.result.createObjectStore("progress");
        const db = await new Promise<IDBDatabase>((resolve, reject) => {
          open.onsuccess = () => resolve(open.result);
          open.onerror = () => reject(open.error);
        });
        const transaction = db.transaction("progress", "readwrite");
        transaction
          .objectStore("progress")
          .put({ attempts: 7, wordId: "retained-01" }, "kept");
        await new Promise<void>((resolve, reject) => {
          transaction.oncomplete = () => resolve();
          transaction.onerror = () => reject(transaction.error);
        });
        db.close();
      });
      await first.close();

      // A real TCP connection stays open. Playwright routing/offline mode would
      // not reproduce the service worker's fetch waiting indefinitely.
      stallHTML = true;
      const page = await context.newPage();
      const started = Date.now();
      await page.goto(`${url}?utm_source=bookmark`, {
        waitUntil: "domcontentloaded",
        timeout: 9000,
      });
      await expect(page.locator("#root")).toHaveText("Jeongyeon aaaaaa");
      expect(Date.now() - started).toBeLessThan(8500);
      expect(heldHTML.length).toBeGreaterThan(0);
      expect(await offlineReady(page)).toBe(true);

      // The late successful shell is cached for a future visit. The document
      // already shown from cache must retain the assets of its own version.
      version = "bbbbbb";
      stallHTML = false;
      heldHTML
        .splice(0)
        .forEach((response) =>
          finish(response, html(version), "text/html;charset=utf-8"),
        );
      await expect
        .poll(() =>
          page.evaluate(async () => {
            for (const name of await caches.keys()) {
              if (!name.startsWith("jeongyeon-offline:")) continue;
              const shell = await (
                await caches.open(name)
              ).match(new URL("./", location.href));
              if (shell && (await shell.text()).includes("index-bbbbbb.js"))
                return true;
            }
            return false;
          }),
        )
        .toBe(true);
      const assetVersions = await page.evaluate(async () => {
        const paths: string[] = [];
        for (const name of await caches.keys())
          if (name.startsWith("jeongyeon-offline:"))
            for (const key of await (await caches.open(name)).keys())
              paths.push(new URL(key.url).pathname);
        return paths;
      });
      expect(assetVersions).toContain(`${prefix}assets/index-aaaaaa.js`);
      expect(assetVersions).toContain(`${prefix}assets/index-bbbbbb.js`);
      await expect(page.locator("#root")).toHaveText("Jeongyeon aaaaaa");

      stallVocabulary = true;
      const pair = await page.evaluate(async () => {
        const [body, manifest] = await Promise.all([
          fetch("./data/vocabulary.txt"),
          fetch("./data/vocabulary-version.json"),
        ]);
        return { body: await body.text(), manifest: await manifest.json() };
      });
      expect(pair).toEqual({ body: oldBody, manifest: metadata(oldBody) });
      expect(heldCorpus.length).toBeGreaterThan(0);
      expect(heldManifest.length).toBeGreaterThan(0);
      // An inconsistent late update must leave the last complete pair intact.
      stallVocabulary = false;
      heldCorpus
        .splice(0)
        .forEach((response) =>
          finish(response, newBody, "text/plain;charset=utf-8"),
        );
      heldManifest
        .splice(0)
        .forEach((response) =>
          finish(
            response,
            JSON.stringify(metadata(oldBody)),
            "application/json",
          ),
        );
      await context.setOffline(true);
      await page.reload();
      await expect(page.locator("#root")).toHaveText("Jeongyeon bbbbbb");
      expect(await offlineReady(page)).toBe(true);
      const restored = await page.evaluate(async () => {
        const [body, manifest] = await Promise.all([
          fetch("./data/vocabulary.txt"),
          fetch("./data/vocabulary-version.json"),
        ]);
        const open = indexedDB.open("jeongyeon-network-regression", 1);
        const db = await new Promise<IDBDatabase>((resolve) => {
          open.onsuccess = () => resolve(open.result);
        });
        const request = db
          .transaction("progress")
          .objectStore("progress")
          .get("kept");
        const progress = await new Promise((resolve) => {
          request.onsuccess = () => resolve(request.result);
        });
        db.close();
        return {
          body: await body.text(),
          manifest: await manifest.json(),
          progress,
        };
      });
      expect(restored).toEqual({
        body: oldBody,
        manifest: metadata(oldBody),
        progress: { attempts: 7, wordId: "retained-01" },
      });
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBe(390);
    } finally {
      await context.close();
      server.closeAllConnections();
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });
}

for (const prefix of ["/", "/pages-test/"]) {
  for (const stalledPart of ["headers", "body"] as const) {
    test(`fast HTML with a stalled new bundle ${stalledPart} keeps the complete ${prefix} app usable`, async ({
      browser,
    }) => {
      let version = "aaaaaa";
      const heldAssets: ServerResponse[] = [];
      const html = (hash: string) =>
        `<!doctype html><html lang="vi"><meta charset="utf-8"><title>Jeongyeon</title><div id="root">Đang mở</div><script src="./assets/index-${hash}.js"></script></html>`;
      const script = (hash: string) =>
        `window.fixtureVersion=${JSON.stringify(hash)};document.querySelector('#root').textContent='Jeongyeon '+window.fixtureVersion;navigator.serviceWorker.register('./sw.js');`;
      const finish = (response: ServerResponse, body: string, type: string) => {
        response.writeHead(200, {
          "content-type": type,
          "cache-control": "no-store",
        });
        response.end(body);
      };
      const server = createServer((request, response) => {
        const path = new URL(request.url!, "http://fixture.test").pathname;
        if (path === prefix || path === `${prefix}index.html`)
          finish(response, html(version), "text/html;charset=utf-8");
        else if (path === `${prefix}sw.js`) {
          response.setHeader("service-worker-allowed", prefix);
          finish(
            response,
            readFileSync("public/sw.js", "utf8"),
            "application/javascript",
          );
        } else if (path === `${prefix}assets/index-aaaaaa.js`)
          finish(response, script("aaaaaa"), "application/javascript");
        else if (path === `${prefix}assets/index-bbbbbb.js`) {
          if (stalledPart === "body") {
            response.writeHead(200, {
              "content-type": "application/javascript",
              "cache-control": "no-store",
            });
            response.write("/* incomplete new bundle */\n");
          }
          heldAssets.push(response);
        } else if (path === `${prefix}data/vocabulary.txt`)
          finish(response, oldBody, "text/plain;charset=utf-8");
        else if (path === `${prefix}data/vocabulary-version.json`)
          finish(
            response,
            JSON.stringify(metadata(oldBody)),
            "application/json",
          );
        else {
          response.writeHead(404);
          response.end();
        }
      });
      await new Promise<void>((resolve) =>
        server.listen(0, "127.0.0.1", resolve),
      );
      const url = `http://127.0.0.1:${(server.address() as { port: number }).port}${prefix}`;
      const context = await browser.newContext({
        viewport: { width: 390, height: 844 },
      });
      try {
        const first = await context.newPage();
        await first.goto(url);
        await expect(first.locator("#root")).toHaveText("Jeongyeon aaaaaa");
        await first.waitForFunction(() => !!navigator.serviceWorker.controller);
        expect(await offlineReady(first)).toBe(true);
        await first.close();
        version = "bbbbbb";
        const page = await context.newPage();
        const started = Date.now();
        await page.goto(`${url}?utm_source=asset-stall`, {
          waitUntil: "domcontentloaded",
          timeout: 9000,
        });
        await expect(page.locator("#root")).toHaveText("Jeongyeon aaaaaa");
        expect(Date.now() - started).toBeLessThan(8500);
        expect(heldAssets.length).toBeGreaterThan(0);
        expect(await offlineReady(page)).toBe(true);
        for (const response of heldAssets.splice(0)) {
          if (stalledPart === "body") response.end(script("bbbbbb"));
          else finish(response, script("bbbbbb"), "application/javascript");
        }
        await expect
          .poll(() =>
            page.evaluate(async () => {
              for (const name of await caches.keys()) {
                if (!name.startsWith("jeongyeon-offline:")) continue;
                const cache = await caches.open(name);
                const shell = await cache.match(new URL("./", location.href));
                if (shell && (await shell.text()).includes("index-bbbbbb.js")) {
                  return (
                    !!(await cache.match(
                      new URL("./assets/index-aaaaaa.js", location.href),
                    )) &&
                    !!(await cache.match(
                      new URL("./assets/index-bbbbbb.js", location.href),
                    ))
                  );
                }
              }
              return false;
            }),
          )
          .toBe(true);
        await expect(page.locator("#root")).toHaveText("Jeongyeon aaaaaa");
        await context.setOffline(true);
        await page.reload();
        await expect(page.locator("#root")).toHaveText("Jeongyeon bbbbbb");
        expect(await offlineReady(page)).toBe(true);
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth),
        ).toBe(390);
      } finally {
        await context.close();
        server.closeAllConnections();
        await new Promise<void>((resolve) => server.close(() => resolve()));
      }
    });
  }
}
