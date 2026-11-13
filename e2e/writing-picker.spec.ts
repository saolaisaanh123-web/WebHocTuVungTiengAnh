import { expect, test, type Page } from "@playwright/test";
import type { State } from "../src/core";

async function snapshot(page: Page): Promise<State> {
  return page.evaluate(async () => {
    const path = "/src/core.ts";
    return (await import(/* @vite-ignore */ path)).read();
  });
}

for (const width of [320, 1280]) {
  test(`full-corpus writing picker distinguishes senses, bounds options and preserves the current draft at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.goto("/");
    await expect(
      page.getByRole("heading", { name: "Hôm nay, mình học gì?" }),
    ).toBeVisible();
    const before = await snapshot(page);
    await page.getByRole("button", { name: "Tiến độ", exact: true }).click();
    const picker = page.getByRole("combobox", {
      name: "Từ để luyện viết",
      exact: true,
    });
    const search = page.getByRole("searchbox", {
      name: "Tìm từ để luyện viết",
      exact: true,
    });
    const editor = page.getByRole("textbox", {
      name: "Câu tiếng Anh của bạn",
      exact: true,
    });
    await expect(picker).toBeVisible();
    const initial = await picker.inputValue();
    await editor.fill("I want to keep this draft while searching.");
    expect(await picker.locator("option").count()).toBeLessThanOrEqual(61);
    await page
      .getByRole("group", { name: "Trang từ để luyện viết" })
      .getByRole("button", { name: "Trang sau", exact: true })
      .click();
    await expect(picker).toHaveValue(initial);
    await expect(editor).toHaveValue(
      "I want to keep this draft while searching.",
    );
    expect(await picker.locator("option").count()).toBeLessThanOrEqual(61);

    await search.fill("run");
    await expect(
      picker.locator('option[value="run-verb-manage-01"]'),
    ).toContainText("Động từ · verb");
    await expect(
      picker.locator('option[value="run-verb-manage-01"]'),
    ).toContainText("điều hành");
    await expect(picker).toHaveValue(initial);
    await expect(editor).toHaveValue(
      "I want to keep this draft while searching.",
    );
    await picker.selectOption("run-verb-manage-01");
    await editor.fill("She runs a small store.");
    await search.fill("mon qua");
    await expect(picker).toHaveValue("run-verb-manage-01");
    await expect(picker.locator("optgroup").first()).toHaveAttribute(
      "label",
      "Đang chọn · ngoài kết quả trên trang này",
    );
    await expect(editor).toHaveValue("She runs a small store.");
    await expect(
      picker.locator('option[value="present-noun-gift-01"]'),
    ).toContainText("Danh từ · noun");

    await search.fill("zzzznotaword");
    await expect(
      page.locator(".writing-word-picker").getByRole("status"),
    ).toContainText("Không tìm thấy");
    await expect(picker).toHaveValue("run-verb-manage-01");
    await expect(editor).toHaveValue("She runs a small store.");
    await search.fill("dieu hanh");
    await expect(
      picker.locator('option[value="run-verb-manage-01"]'),
    ).toContainText("điều hành");
    await page.context().setOffline(true);
    await search.fill("run");
    await expect(
      picker.locator('option[value="run-verb-manage-01"]'),
    ).toBeAttached();
    const after = await snapshot(page);
    expect(after.history).toEqual(before.history);
    expect(after.schedules).toEqual(before.schedules);
    expect(after.session).toEqual(before.session);
    expect(after.entries).toEqual(before.entries);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(width);
  });
}
