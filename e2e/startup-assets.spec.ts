import { expect, test } from "@playwright/test";

const vocabulary = `id: personal-startup-check
word: available
meaning_vi: có sẵn; có thời gian
part_of_speech: adjective
example_en: I am available this afternoon.
example_vi: Chiều nay tôi rảnh.
content_status: reviewed
learning_status: ready
`;

test("first visit times out a stalled public transfer and successfully retries without a blank page", async ({
  page,
}) => {
  let stalled = true;
  let release: () => void = () => {};
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.clock.install();
  await page.route("**/data/vocabulary-version.json", (route) =>
    route.fulfill({ status: 404, body: "not configured" }),
  );
  await page.route("**/data/vocabulary.txt", async (route) => {
    if (stalled) {
      await held;
      await route.abort().catch(() => {});
    } else
      await route.fulfill({
        contentType: "text/plain;charset=utf-8",
        body: vocabulary,
      });
  });
  const request = page.waitForRequest("**/data/vocabulary.txt");
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await request;
  await expect(page.getByRole("status")).toContainText(
    "Lần đầu cần tải kho từ",
  );
  await page.clock.runFor(30_010);
  await expect(page.getByRole("alert")).toContainText("Kết nối quá chậm");
  await expect(
    page.getByRole("button", { name: "Thử tải lại", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText("Khôi phục từ JSON đã sao lưu", { exact: true }),
  ).toBeVisible();
  stalled = false;
  release();
  await page.getByRole("button", { name: "Thử tải lại", exact: true }).click();
  await page.clock.runFor(100);
  await expect(
    page.getByRole("button", { name: "Kho từ", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Kho từ", exact: true }).click();
  await expect(page.locator(".word-card h3")).toHaveText(["available"]);
});
