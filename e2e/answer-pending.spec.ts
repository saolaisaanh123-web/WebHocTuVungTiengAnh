import { expect, test, type Page } from "@playwright/test";
import { contentKey, type State } from "../src/core";

async function snapshot(page: Page): Promise<State> {
  return page.evaluate(async () => {
    const path = "/src/core.ts";
    return (await import(/* @vite-ignore */ path)).read();
  });
}

async function openLesson(page: Page) {
  await page.route("**/data/vocabulary-version.json", (route) =>
    route.fulfill({ status: 404, body: "test fixture" }),
  );
  await page.route("**/data/vocabulary.txt", (route) =>
    route.fulfill({
      contentType: "text/plain;charset=utf-8",
      body: "id: pending-practice\nword: practice\npart_of_speech: verb\nmeaning_vi: luyện tập\nexample_en: We practice speaking English.\nexample_vi: Chúng tôi luyện nói tiếng Anh.\nlearning_status: ready\ncontent_status: reviewed\n",
    }),
  );
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Hôm nay, mình học gì?" }),
  ).toBeVisible();
  const state = await snapshot(page);
  const word = state.entries["pending-practice"].word;
  state.session = {
    id: "answer-pending-session",
    queue: [{ id: word.id, skill: 1, review: "answer-pending-review" }],
    index: 0,
    started: Date.now(),
    count: 1,
    scheduled: true,
    draft: {
      key: "answer-pending-session:0",
      answer: "practice",
      hint: false,
      revealed: false,
    },
  };
  state.schedules[`${word.id}:1`] = {
    last: Date.now() - 86400000,
    due: Date.now() + 86400000,
    step: 2,
    contentVersion: contentKey(word, 1),
  };
  await page.evaluate(async (state) => {
    const path = "/src/core.ts";
    const core = await import(/* @vite-ignore */ path);
    await core.save(state, await core.read(), { replace: true });
  }, state);
  await page.reload();
  await page
    .getByRole("button", { name: "Tiếp tục phiên học", exact: true })
    .click();
  await expect(
    page.getByRole("textbox", { name: "Câu trả lời", exact: true }),
  ).toHaveValue("practice");
  return state;
}

async function holdStorage(page: Page) {
  // A second tab's real transaction keeps the app's write pending. This tests
  // the entire interval before durable success, not an artificial UI timer.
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
      store.get("__pending_answer_test__").onsuccess = () => {
        if (active) hold();
      };
    };
    hold();
    (window as any).__releasePendingAnswer = () => {
      active = false;
      db.close();
    };
  });
}

async function releaseStorage(page: Page) {
  await page.evaluate(() => (window as any).__releasePendingAnswer());
}

test("pending grading freezes the submitted text and reveal action until the exact answer is recorded", async ({
  page,
}) => {
  await openLesson(page);
  const answer = page.getByRole("textbox", {
    name: "Câu trả lời",
    exact: true,
  });
  await holdStorage(page);
  await page.getByRole("button", { name: "Kiểm tra", exact: true }).click();
  try {
    await expect(answer).toBeDisabled();
    await expect(answer).toHaveValue("practice");
    await expect(
      page.getByRole("button", { name: "Mở đáp án (có gợi ý)", exact: true }),
    ).toBeDisabled();
    await expect(
      page.getByRole("button", { name: "← Lưu & tạm dừng", exact: true }),
    ).toBeDisabled();
    await expect(page.locator(".study .notice.success")).toHaveCount(0);
  } finally {
    await releaseStorage(page);
  }
  await expect(page.locator(".study .notice.success")).toContainText(
    "Chính xác!",
  );
  await expect(answer).toHaveValue("practice");
  const saved = await snapshot(page);
  expect(saved.history).toHaveLength(1);
  expect(saved.history[0]).toMatchObject({
    answer: "practice",
    correct: true,
    hint: false,
    wordId: "pending-practice",
  });
});

test("pending pause freezes edits and grading, then restores the exact composed draft with unchanged evidence", async ({
  page,
}) => {
  const original = await openLesson(page);
  const answer = page.getByRole("textbox", {
    name: "Câu trả lời",
    exact: true,
  });
  const composed = "luyện tập và ghi nhớ".normalize("NFD");
  await answer.evaluate((element, value) => {
    const input = element as HTMLTextAreaElement;
    input.focus();
    input.dispatchEvent(
      new CompositionEvent("compositionstart", { bubbles: true }),
    );
    input.value = value;
    input.dispatchEvent(
      new InputEvent("input", {
        bubbles: true,
        inputType: "insertCompositionText",
        isComposing: true,
        data: value,
      }),
    );
  }, composed);
  await holdStorage(page);
  await page
    .getByRole("button", { name: "← Lưu & tạm dừng", exact: true })
    .click();
  try {
    await expect(
      page.getByRole("button", { name: "Đang lưu phiên…", exact: true }),
    ).toBeDisabled();
    await expect(answer).toBeDisabled();
    await expect(answer).toHaveValue(composed);
    await expect(
      page.getByRole("button", { name: "Kiểm tra", exact: true }),
    ).toBeDisabled();
    await expect(
      page.getByRole("button", { name: "Mở đáp án (có gợi ý)", exact: true }),
    ).toBeDisabled();
  } finally {
    await releaseStorage(page);
  }
  await expect(
    page.getByRole("heading", { name: "Hôm nay, mình học gì?" }),
  ).toBeVisible();
  const saved = await snapshot(page);
  expect(saved.session?.draft?.answer).toBe(composed);
  expect(saved.session?.queue).toEqual(original.session?.queue);
  expect(saved.history).toEqual(original.history);
  expect(saved.schedules).toEqual(original.schedules);
  await page.reload();
  await page
    .getByRole("button", { name: "Tiếp tục phiên học", exact: true })
    .click();
  await expect(
    page.getByRole("textbox", { name: "Câu trả lời", exact: true }),
  ).toHaveValue(composed);
});
