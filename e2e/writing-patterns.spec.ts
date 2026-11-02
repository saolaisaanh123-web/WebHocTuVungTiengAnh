import { expect, test, type Page } from "@playwright/test";
import { serialize, type State, type Word } from "../src/core";

const avoid: Word = {
  id: "avoid-01",
  word: "avoid",
  part_of_speech: "verb",
  meaning_vi: "tránh",
  example_en: "I avoid driving during rush hour.",
  example_vi: "Tôi tránh lái xe vào giờ cao điểm.",
  learning_status: "ready",
  content_status: "reviewed",
};
async function snapshot(page: Page): Promise<State> {
  return page.evaluate(async () => {
    const path = "/src/core.ts";
    const core = await import(/* @vite-ignore */ path);
    return core.read();
  });
}

for (const width of [320, 1280]) {
  test(`new avoid feedback explains the exact span, links its source and preserves an offline revision at ${width}px`, async ({
    page,
    context,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.route("**/data/vocabulary.txt", (route) =>
      route.fulfill({
        contentType: "text/plain;charset=utf-8",
        body: serialize([avoid]),
      }),
    );
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto("/");
    await expect(
      page.getByRole("heading", { name: "Hôm nay, mình học gì?" }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Luyện tập", exact: true }).click();
    await page.locator(".practice-card").nth(5).click();
    await page.getByRole("button", { name: /Bắt đầu luyện/ }).click();
    const editor = page.getByRole("textbox", { name: "Câu tiếng Anh của bạn" });
    await expect(editor).toBeVisible();
    await snapshot(page);
    await context.setOffline(true);
    await editor.fill("I avoid to drive during rush hour.");
    await page
      .getByRole("button", { name: "Kiểm tra cấu trúc và lưu", exact: true })
      .click();
    await expect(page.locator(".writing-original mark")).toHaveText(
      "avoid to drive",
    );
    await expect(page.locator(".writing-proposal p")).toHaveText(
      "I avoid driving during rush hour.",
    );
    const reference = page.getByRole("link", {
      name: "Oxford Advanced American Dictionary — avoid",
      exact: true,
    });
    await expect(reference).toHaveAttribute(
      "href",
      "https://www.oxfordlearnersdictionaries.com/definition/american_english/avoid",
    );
    await expect(reference).toHaveAttribute("rel", "noopener noreferrer");
    await expect(reference).toBeVisible();
    const first = (await snapshot(page)).writing![0];
    expect(first.status).toBe("issues");
    expect(first.assessment.usage).toBe("uncertain");
    await page
      .getByRole("button", { name: "Dùng gợi ý để viết lại", exact: true })
      .click();
    await expect(editor).toHaveValue("I avoid driving during rush hour.");
    await page
      .getByRole("button", { name: "Kiểm tra cấu trúc và lưu", exact: true })
      .click();
    await expect(
      page.getByRole("heading", { name: "Chưa thể chấm tự động", exact: true }),
    ).toBeVisible();
    const after = await snapshot(page);
    expect(after.writing).toHaveLength(2);
    expect(after.writing![0]).toEqual(first);
    expect(after.writing![1]).toMatchObject({
      parentId: first.id,
      status: "ungraded",
      text: "I avoid driving during rush hour.",
    });
    expect(after.history).toEqual([]);
    expect(after.schedules).toEqual({});
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(width);
    expect(errors).toEqual([]);
    await context.setOffline(false);
  });
}
