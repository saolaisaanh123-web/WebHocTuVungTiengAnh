import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import {
  contentKey,
  empty,
  merge,
  parse,
  serialize,
  type State,
} from "../src/core";

const corpus = parse(readFileSync("public/data/vocabulary.txt", "utf8"));
const manage = corpus.find((w) => w.id === "run-verb-manage-01")!;
const physical = corpus.find(
  (w) =>
    w.word === "run" && w.id !== manage.id && !w.id.startsWith("run-verb-"),
)!;
const achieve = corpus.find((w) => w.id === "achieve-01")!;
const words = [manage, physical, achieve];
async function snapshot(page: Page): Promise<State> {
  return page.evaluate(async () => {
    const path = "/src/core.ts";
    return (await import(/* @vite-ignore */ path)).read();
  });
}
async function fixture(page: Page) {
  const text = serialize(words);
  await page.route("**/data/vocabulary-version.json", (route) =>
    route.fulfill({
      contentType: "application/json",
      body: JSON.stringify({
        version: createHash("sha256").update(text).digest("hex"),
        bytes: Buffer.byteLength(text),
        entryCount: words.length,
      }),
    }),
  );
  await page.route("**/data/vocabulary.txt", (route) =>
    route.fulfill({ contentType: "text/plain;charset=utf-8", body: text }),
  );
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Hôm nay, mình học gì?" }),
  ).toBeVisible();
  const state = await snapshot(page);
  state.session = {
    id: "guide-existing-session",
    queue: [{ id: achieve.id, skill: 1, review: "guide-due" }],
    index: 0,
    started: Date.now(),
    count: 1,
    scheduled: true,
    draft: {
      key: "guide-existing-session:0",
      answer: "keep-old-answer",
      hint: false,
      revealed: false,
    },
  };
  state.schedules[`${achieve.id}:1`] = {
    last: Date.now() - 86400000,
    due: Date.now() + 86400000,
    step: 2,
    contentVersion: contentKey(achieve, 1),
  };
  await page.evaluate(async (state) => {
    const path = "/src/core.ts";
    const core = await import(/* @vite-ignore */ path);
    await core.save(state, await core.read(), { replace: true });
  }, state);
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Hôm nay, mình học gì?" }),
  ).toBeVisible();
}
for (const width of [320, 1280]) {
  test(`context guide and meaning comparison lead to writing without replacing the current lesson at ${width}px`, async ({
    page,
    context,
  }) => {
    await page.setViewportSize({ width, height: 844 });
    await fixture(page);
    const before = await snapshot(page);
    await page.getByRole("button", { name: "Kho từ", exact: true }).click();
    await page
      .getByRole("textbox", { name: "Tìm từ và nghĩa", exact: true })
      .fill("run");
    await page
      .locator(".word-card")
      .filter({ has: page.locator(`p[data-exposure-id="${manage.id}"]`) })
      .click();
    const guide = page.locator(".usage-context-guide");
    await guide.locator("summary").click();
    await expect(guide.locator(".usage-guide-situations article")).toHaveCount(
      2,
    );
    await expect(
      guide.locator(".usage-guide-situations article").first(),
    ).toContainText(manage.example_en);
    await expect(
      guide.locator(".usage-guide-situations article").first(),
    ).toContainText(manage.example_vi);
    await expect(guide.locator("mark").first()).toHaveText(/run/i);
    await expect(guide.locator(".usage-guide-scope")).toContainText(
      "Nghĩa và từ loại có nguồn đối chiếu",
    );
    await expect(
      guide.locator(".usage-context-guide-sources a").first(),
    ).toHaveAttribute("href", /^https:\/\//);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(width);
    await page
      .locator(".dict-related-senses button")
      .filter({ hasText: physical.meaning_vi })
      .click();
    await expect(page.locator(".dict-translation")).toHaveText(
      physical.meaning_vi,
    );
    await page
      .locator(".dict-related-senses button")
      .filter({ hasText: manage.meaning_vi })
      .click();
    await expect(page.locator(".dict-translation")).toHaveText(
      manage.meaning_vi,
    );
    await page
      .getByRole("button", { name: "Viết câu với từ này", exact: true })
      .click();
    await expect(page.locator(".dict-entry")).toHaveCount(0);
    const editor = page.getByRole("textbox", {
      name: "Câu tiếng Anh của bạn",
      exact: true,
    });
    await expect(editor).toBeVisible();
    await snapshot(page);
    await context.setOffline(true);
    await editor.fill("I run a small club.");
    await page
      .getByRole("button", { name: "Kiểm tra cấu trúc và lưu", exact: true })
      .click();
    await expect(
      page.getByRole("heading", { name: "Chưa thể chấm tự động", exact: true }),
    ).toBeVisible();
    const after = await snapshot(page);
    expect(after.session).toEqual(before.session);
    expect(after.schedules).toEqual(before.schedules);
    expect(after.history).toEqual(before.history);
    expect(after.writing?.at(-1)).toMatchObject({
      wordId: manage.id,
      text: "I run a small club.",
      status: "ungraded",
    });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(width);
  });
}

test("an in-progress IME answer is saved exactly on pause and restored without grading or changing the queue", async ({
  page,
}) => {
  await fixture(page);
  await page
    .getByRole("button", { name: "Tiếp tục phiên học", exact: true })
    .click();
  const field = page.getByRole("textbox", { name: "Câu trả lời", exact: true });
  const text = "thực hành, dữ liệu không mất".normalize("NFD");
  await field.evaluate((element, text) => {
    const input = element as HTMLTextAreaElement;
    input.focus();
    input.dispatchEvent(
      new CompositionEvent("compositionstart", { bubbles: true }),
    );
    input.value = text;
    input.dispatchEvent(
      new InputEvent("input", {
        bubbles: true,
        inputType: "insertCompositionText",
        isComposing: true,
        data: text,
      }),
    );
  }, text);
  await expect(field).toHaveValue(text);
  // A real competing transaction holds the save, as another tab can do.
  // The button must acknowledge the click without waiting for that lock.
  await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open("lexi-learning");
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    let active = true;
    const stores = Array.from(db.objectStoreNames);
    const tx = db.transaction(stores, "readwrite");
    const store = tx.objectStore(stores[0]);
    const hold = () => {
      store.get("__pause_read_only_test__").onsuccess = () => {
        if (active) hold();
      };
    };
    hold();
    (window as any).__releasePauseTest = () => {
      active = false;
      db.close();
    };
  });
  await page.getByRole("button", { name: /Lưu & tạm dừng/ }).click();
  try {
    await expect(
      page.getByRole("button", { name: "Đang lưu phiên…", exact: true }),
    ).toBeDisabled();
  } finally {
    await page.evaluate(() => (window as any).__releasePauseTest());
  }
  await expect(
    page.getByRole("heading", { name: "Hôm nay, mình học gì?" }),
  ).toBeVisible();
  const state = await snapshot(page);
  expect(state.session?.draft?.answer).toBe(text);
  expect(state.session?.queue).toEqual([
    { id: achieve.id, skill: 1, review: "guide-due" },
  ]);
  expect(state.history).toHaveLength(0);
  await page.reload();
  await page
    .getByRole("button", { name: "Tiếp tục phiên học", exact: true })
    .click();
  await expect(
    page.getByRole("textbox", { name: "Câu trả lời", exact: true }),
  ).toHaveValue(text);
});
