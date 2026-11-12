import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import {
  contentKey,
  parse,
  type Result,
  type Session,
  type State,
} from "../src/core";

const corpus = parse(readFileSync("public/data/vocabulary.txt", "utf8"));
const available = corpus.find((word) => word.id === "available-01")!;
async function snapshot(page: Page): Promise<State> {
  return page.evaluate(async () => {
    const path = "/src/core.ts";
    return (await import(/* @vite-ignore */ path)).read();
  });
}

for (const width of [390, 1280]) {
  test(`rapid full-corpus search uses the final Vietnamese query and preserves the scheduled lesson at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 844 });
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto("/");
    await expect(
      page.getByRole("heading", { name: /^Hôm nay, mình học gì\?/ }),
    ).toBeVisible();
    const initial = await snapshot(page);
    expect(Object.keys(initial.entries)).toHaveLength(corpus.length);
    const now = Date.now();
    const history: Result[] = Array.from({ length: 500 }, (_, i) => {
      const word = corpus[i];
      return {
        id: `interaction-history:${i}`,
        wordId: word.id,
        time: now - 86400000 - i * 1000,
        skill: 1,
        answer: word.word,
        correct: i % 7 !== 0,
        hint: false,
        method: "rule",
        elapsed: 1000,
        session: `interaction-history:${i}`,
        review: `interaction-history:${i}`,
        gap: 0,
        first: true,
        independent: false,
        evidenceVersion: 2,
        scheduled: false,
        contentVersion: contentKey(word, 1),
      };
    });
    // Use the durable store's chronological order so exact preservation checks
    // do not mistake its existing deterministic normalization for a mutation.
    history.sort((a, b) => a.time - b.time || a.id.localeCompare(b.id));
    const scheduled: Session = {
      id: "interaction-scheduled",
      queue: [{ id: available.id, skill: 1, review: "interaction-due" }],
      index: 0,
      started: now,
      count: 1,
      scheduled: true,
      draft: {
        key: "interaction-scheduled:0",
        answer: "giữ nguyên bản nháp",
        hint: false,
        revealed: false,
      },
    };
    const seeded = {
      ...initial,
      history,
      session: scheduled,
      schedules: {
        [`${available.id}:1`]: {
          last: now - 86400000,
          due: now + 86400000,
          step: 2,
          contentVersion: contentKey(available, 1),
        },
      },
    };
    await page.evaluate(async (state) => {
      const path = "/src/core.ts";
      const core = await import(/* @vite-ignore */ path);
      await core.save(state, await core.read(), { replace: true });
    }, seeded);
    await page.reload();
    await expect(
      page.getByRole("heading", { name: /^Hôm nay, mình học gì\?/ }),
    ).toBeVisible();
    if (width === 390) {
      const cdp = await page.context().newCDPSession(page);
      await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
    }
    await page.getByRole("button", { name: "Kho từ", exact: true }).click();
    const search = page.getByRole("textbox", {
      name: "Tìm từ và nghĩa",
      exact: true,
    });
    // Begin a cold index, then replace the query before navigating. The new
    // practice must not inherit the earlier headword or an incomplete index.
    await search.fill("went");
    await search.fill(available.meaning_vi);
    await expect(search).toHaveValue(available.meaning_vi);
    await page.getByRole("button", { name: "Luyện tập", exact: true }).click();
    const start = page.getByRole("button", { name: /^Bắt đầu luyện/ });
    await expect(start).toHaveText(/Bắt đầu luyện · 1 mục/);
    await expect(start).toBeEnabled();
    await start.click();
    await expect(
      page.getByRole("textbox", { name: "Câu trả lời", exact: true }),
    ).toBeVisible();
    const started = await snapshot(page);
    expect(started.session?.scheduled).toBe(false);
    expect(started.session?.queue.map((task) => task.id)).toEqual([
      available.id,
    ]);
    expect(started.pausedScheduled).toEqual(scheduled);
    expect(started.schedules).toEqual(seeded.schedules);
    expect(started.history).toEqual(history);
    const answer = page.getByRole("textbox", {
      name: "Câu trả lời",
      exact: true,
    });
    await answer.fill("available");
    await page
      .getByRole("button", { name: "← Lưu & tạm dừng", exact: true })
      .click();
    await expect(
      page.getByRole("heading", { name: /^Hôm nay, mình học gì\?/ }),
    ).toBeVisible();
    const paused = await snapshot(page);
    expect(paused.session?.draft?.answer).toBe("available");
    expect(paused.pausedScheduled).toEqual(scheduled);
    expect(paused.schedules).toEqual(seeded.schedules);
    expect(paused.history).toEqual(history);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(width);
    expect(errors).toEqual([]);
  });
}
