import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import {
  contentKey,
  empty,
  merge,
  parse,
  serialize,
  type State,
} from "../src/core";
import type { MeaningQuestion } from "../src/meaning-practice";

const questions: MeaningQuestion[] = JSON.parse(
  readFileSync("data/meaning-checks/common-senses.json", "utf8"),
).slice(0, 3);
const corpus = parse(readFileSync("public/data/vocabulary.txt", "utf8"));
const fixtureWords = corpus.filter(
  (w) =>
    questions.some((q) => q.wordId === w.id) ||
    w.id === "broadband-01" ||
    w.id === "improve-01",
);
async function snapshot(page: Page): Promise<State> {
  return page.evaluate(async () => {
    const path = "/src/core.ts";
    return (await import(/* @vite-ignore */ path)).read();
  });
}
async function fixture(page: Page) {
  const txt = serialize(fixtureWords);
  await page.route("**/data/vocabulary-version.json", (route) =>
    route.fulfill({
      contentType: "application/json",
      body: JSON.stringify({
        version: createHash("sha256").update(txt).digest("hex"),
        bytes: Buffer.byteLength(txt),
        entryCount: fixtureWords.length,
      }),
    }),
  );
  await page.route("**/data/vocabulary.txt", (route) =>
    route.fulfill({ contentType: "text/plain;charset=utf-8", body: txt }),
  );
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Hôm nay, mình học gì?" }),
  ).toBeVisible();
}
for (const width of [320, 1280]) {
  test(`meaning recognition hides answers, survives reload, records offline and preserves due/session at ${width}px`, async ({
    page,
    context,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await fixture(page);
    const initial = await snapshot(page);
    const seeded = merge(empty(), fixtureWords, "default");
    seeded.sourceVersion = initial.sourceVersion;
    seeded.schedules[`${questions[0].wordId}:0`] = {
      last: Date.now() - 86400000,
      due: Date.now() + 86400000,
      step: 3,
      contentVersion: contentKey(seeded.entries[questions[0].wordId].word, 0),
    };
    seeded.session = {
      id: "old-scheduled",
      queue: [{ id: questions[0].wordId, skill: 1, review: "old-review" }],
      index: 0,
      count: 1,
      started: Date.now(),
      scheduled: true,
      draft: {
        key: "old-scheduled:0",
        answer: "keep-this-draft",
        hint: false,
        revealed: false,
      },
    };
    await page.evaluate(async (state) => {
      const path = "/src/core.ts";
      const core = await import(/* @vite-ignore */ path);
      await core.save(state, await core.read(), { replace: true });
    }, seeded);
    await page.reload();
    await page.getByRole("button", { name: "Luyện tập", exact: true }).click();
    const panel = page.locator(".meaning-practice");
    await panel
      .getByRole("button", { name: "Luyện phân biệt nghĩa", exact: true })
      .click();
    const en = (await panel.locator(".meaning-sentence").innerText()).trim();
    const q = questions.find((item) => item.en === en)!;
    expect(q).toBeTruthy();
    await expect(panel.getByText(q.vi, { exact: true })).toHaveCount(0);
    await expect(panel.getByText(q.explanation, { exact: true })).toHaveCount(
      0,
    );
    await page.reload();
    await page.getByRole("button", { name: "Luyện tập", exact: true }).click();
    await expect(panel.locator(".meaning-sentence")).toHaveText(en);
    const before = await snapshot(page);
    expect(before.history).toHaveLength(0);
    await context.setOffline(true);
    await panel
      .getByRole("radio", {
        name: q.options.find((o) => o.id === q.correctOptionId)!.text,
        exact: true,
      })
      .check();
    await panel
      .getByRole("button", { name: "Kiểm tra nghĩa", exact: true })
      .click();
    await expect(panel.getByRole("status")).toContainText(
      "Đúng với ngữ cảnh này",
    );
    await expect(panel.getByRole("status")).toContainText(q.vi);
    const after = await snapshot(page);
    expect(after.history).toHaveLength(1);
    expect(after.history[0].meaningCheck).toMatchObject({
      questionId: q.id,
      en,
      selectedOptionId: q.correctOptionId,
    });
    expect(after.history[0].meaningCheck!.presentedAt).toBeLessThanOrEqual(
      after.history[0].time,
    );
    expect(after.schedules).toEqual(before.schedules);
    expect(after.session).toEqual(before.session);
    const restored = await page.evaluate(async (state) => {
      const path = "/src/core.ts";
      return (await import(/* @vite-ignore */ path)).validateBackup(
        JSON.parse(JSON.stringify(state)),
      );
    }, after);
    expect(restored.history).toEqual(after.history);
    await panel
      .getByRole("button", { name: "Câu tiếp theo", exact: true })
      .click();
    await expect(panel.locator(".meaning-sentence")).not.toHaveText(en);
    const next = await panel.locator(".meaning-sentence").innerText();
    await panel
      .getByRole("button", { name: "Đổi câu (không chấm)", exact: true })
      .click();
    await expect(panel.locator(".meaning-sentence")).not.toHaveText(next);
    expect((await snapshot(page)).history).toHaveLength(1);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(width);
    for (const label of await panel.locator("fieldset label").all())
      expect((await label.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    expect(errors).toEqual([]);
  });
}
test("audio preflight with no English voice reports setup without recording a learning failure", async ({
  page,
}) => {
  await page.addInitScript(() =>
    Object.defineProperty(window, "speechSynthesis", {
      configurable: true,
      value: {
        getVoices: () => [],
        cancel() {},
        addEventListener() {},
        removeEventListener() {},
      },
    }),
  );
  await fixture(page);
  await page.getByRole("button", { name: "Luyện tập", exact: true }).click();
  await page.locator(".audio-check summary").click();
  const before = await snapshot(page);
  await page
    .getByRole("button", { name: "Phát câu kiểm tra", exact: true })
    .click();
  await expect(page.locator(".audio-check [role=status]")).toContainText(
    "Hãy cài giọng English",
  );
  const after = await snapshot(page);
  expect(after.history).toEqual(before.history);
  expect(after.schedules).toEqual(before.schedules);
});
test("American IPA overlay is source linked without mutating the original vocabulary", async ({
  page,
}) => {
  await fixture(page);
  const before = await snapshot(page);
  await page.getByRole("button", { name: "Kho từ", exact: true }).click();
  await page
    .getByRole("textbox", { name: "Tìm từ và nghĩa", exact: true })
    .fill("broadband");
  await expect(page.locator(".word-card")).toHaveCount(1);
  await page.locator(".word-card").click();
  await expect(page.locator(".dict-ipa")).toHaveText("/ˈbrɔdbænd/");
  await expect(page.locator(".dict-pronunciation + p + p")).toContainText(
    "IPA Anh–Mỹ",
  );
  expect((await snapshot(page)).entries["broadband-01"].word).toEqual(
    before.entries["broadband-01"].word,
  );
  await page.getByRole("button", { name: "Đóng", exact: true }).click();
  await page
    .getByRole("textbox", { name: "Tìm từ và nghĩa", exact: true })
    .fill("improve");
  await expect(page.locator(".word-card")).toHaveCount(1);
  await page.locator(".word-card").click();
  await expect(
    page
      .getByRole("region", { name: "Nghĩa đang học", exact: true })
      .locator(".dict-example-en"),
  ).toHaveText("I practise every day to improve my writing.");
  await page.locator(".dict-american-example summary").click();
  await expect(page.locator(".dict-american-example")).toContainText(
    "I practice every day to improve my writing.",
  );
  expect((await snapshot(page)).entries["improve-01"].word).toEqual(
    before.entries["improve-01"].word,
  );
});

test("saving an older question never deletes a newer draft from another tab", async ({
  page,
  context,
}) => {
  await fixture(page);
  await page.getByRole("button", { name: "Luyện tập", exact: true }).click();
  const oldPanel = page.locator(".meaning-practice");
  await oldPanel
    .getByRole("button", { name: "Luyện phân biệt nghĩa", exact: true })
    .click();
  const oldSentence = await oldPanel.locator(".meaning-sentence").innerText();
  const oldQuestion = questions.find((q) => q.en === oldSentence)!;
  const other = await context.newPage();
  await fixture(other);
  await other.getByRole("button", { name: "Luyện tập", exact: true }).click();
  const newPanel = other.locator(".meaning-practice");
  await expect(newPanel.locator(".meaning-sentence")).toHaveText(oldSentence);
  await newPanel
    .getByRole("button", { name: "Đổi câu (không chấm)", exact: true })
    .click();
  const newSentence = await newPanel.locator(".meaning-sentence").innerText();
  expect(newSentence).not.toBe(oldSentence);
  const newer = await other.evaluate(() =>
    localStorage.getItem("jeongyeon.meaning-draft.v1"),
  );
  await oldPanel
    .getByRole("radio", {
      name: oldQuestion.options.find(
        (o) => o.id === oldQuestion.correctOptionId,
      )!.text,
      exact: true,
    })
    .check();
  await oldPanel
    .getByRole("button", { name: "Kiểm tra nghĩa", exact: true })
    .click();
  await expect(oldPanel.getByRole("status")).toContainText(
    "Đúng với ngữ cảnh này",
  );
  expect(
    await page.evaluate(() =>
      localStorage.getItem("jeongyeon.meaning-draft.v1"),
    ),
  ).toBe(newer);
  await other.reload();
  await other.getByRole("button", { name: "Luyện tập", exact: true }).click();
  await expect(newPanel.locator(".meaning-sentence")).toHaveText(newSentence);
  expect((await snapshot(other)).history).toHaveLength(1);
});
