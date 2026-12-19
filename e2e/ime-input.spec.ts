import { expect, test, type Page, type Locator } from "@playwright/test";

async function openFixture(page: Page) {
  await page.route("**/data/vocabulary-version.json", (route) =>
    route.fulfill({ status: 404, body: "test fixture" }),
  );
  await page.route("**/data/vocabulary.txt", (route) =>
    route.fulfill({
      contentType: "text/plain;charset=utf-8",
      body: "id: ime-test\nword: practice\npart_of_speech: verb\nmeaning_vi: luyện tập\nexample_en: We practice speaking English.\nexample_vi: Chúng tôi luyện nói tiếng Anh.\nlearning_status: ready\ncontent_status: reviewed\n",
    }),
  );
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Hôm nay, mình học gì?" }),
  ).toBeVisible();
}
async function rawInput(
  field: Locator,
  value: string,
  inputType = "insertText",
  composing = false,
  caret?: number,
) {
  await field.evaluate(
    (element, args) => {
      const input = element as HTMLInputElement | HTMLTextAreaElement;
      input.dispatchEvent(
        new InputEvent("beforeinput", {
          bubbles: true,
          inputType: args.inputType,
          data: args.value,
          isComposing: args.composing,
        }),
      );
      // UniKey/other input tools can replace/delete existing native text rather
      // than generate one ordinary React change event per final character.
      input.value = args.value;
      if (args.caret !== undefined)
        input.setSelectionRange(args.caret, args.caret);
      input.dispatchEvent(
        new InputEvent("input", {
          bubbles: true,
          inputType: args.inputType,
          data: args.value,
          isComposing: args.composing,
        }),
      );
    },
    { value, inputType, composing, caret },
  );
}
async function harness(page: Page) {
  await openFixture(page);
  await page.evaluate(async () => {
    const reactPath = "/node_modules/.vite/deps/react.js";
    const domPath = "/node_modules/.vite/deps/react-dom_client.js";
    const componentPath = "/src/ImeInput.tsx";
    const ReactModule = await import(/* @vite-ignore */ reactPath);
    const React = ReactModule.default || ReactModule;
    const DomModule = await import(/* @vite-ignore */ domPath);
    const createRoot = DomModule.createRoot || DomModule.default.createRoot;
    const { ImeInput } = await import(/* @vite-ignore */ componentPath);
    const scope = window as typeof window & { __ime?: any };
    scope.__ime = { values: [], drafts: [] };
    function Harness() {
      const [value, setValue] = React.useState("begin");
      const [legacy, setLegacy] = React.useState("begin");
      const [tick, setTick] = React.useState(0);
      scope.__ime.rerender = () => setTick((n: number) => n + 1);
      scope.__ime.replace = (text: string) => setValue(text);
      return React.createElement(
        "section",
        { "aria-label": "IME regression harness" },
        React.createElement(ImeInput, {
          "aria-label": "Native editing",
          value,
          onValueChange: (text: string) => {
            scope.__ime.values.push(text);
            setValue(text);
          },
          onCompositionDraft: (text: string) => scope.__ime.drafts.push(text),
        }),
        React.createElement("input", {
          "aria-label": "Legacy controlled editing",
          value: legacy,
          onChange: (e: any) => setLegacy(e.target.value),
        }),
        React.createElement(
          "output",
          { "data-testid": "ime-committed" },
          value,
        ),
        React.createElement(
          "output",
          { "data-testid": "legacy-committed" },
          legacy,
        ),
        React.createElement(
          "output",
          { "data-testid": "ime-renders" },
          String(tick),
        ),
      );
    }
    const host = document.createElement("div");
    document.body.append(host);
    const uiRoot = createRoot(host);
    scope.__ime.unmount = () => uiRoot.unmount();
    uiRoot.render(React.createElement(Harness));
  });
  await expect(
    page.getByRole("textbox", { name: "Native editing", exact: true }),
  ).toHaveValue("begin");
}

test("native replacement/delete events commit Vietnamese text even when React change tracking would miss them", async ({
  page,
}) => {
  await harness(page);
  const legacy = page.getByRole("textbox", {
    name: "Legacy controlled editing",
    exact: true,
  });
  const field = page.getByRole("textbox", {
    name: "Native editing",
    exact: true,
  });
  await rawInput(legacy, "nhớ", "insertReplacementText");
  await expect(page.getByTestId("legacy-committed")).toHaveText("begin");
  await rawInput(field, "nhớ", "insertReplacementText");
  await expect(page.getByTestId("ime-committed")).toHaveText("nhớ");
  await rawInput(field, "nh", "deleteContentBackward");
  await expect(page.getByTestId("ime-committed")).toHaveText("nh");
  const decomposed = "bi\u0323 đo\u0323\u0302ng";
  await rawInput(field, decomposed, "insertReplacementText");
  expect(await field.inputValue()).toBe(decomposed);
  expect(await page.getByTestId("ime-committed").textContent()).toBe(
    decomposed,
  );
});

test("composition preserves the browser buffer/caret through unrelated renders and commits its whole value once", async ({
  page,
}) => {
  await harness(page);
  const field = page.getByRole("textbox", {
    name: "Native editing",
    exact: true,
  });
  await field.focus();
  await field.dispatchEvent("compositionstart", { data: "" });
  await rawInput(field, "tieesng", "insertCompositionText", true, 3);
  await page.evaluate(() => (window as any).__ime.rerender());
  await expect(page.getByTestId("ime-renders")).toHaveText("1");
  await expect(field).toHaveValue("tieesng");
  expect(
    await field.evaluate((input: HTMLInputElement) => input.selectionStart),
  ).toBe(3);
  await expect(page.getByTestId("ime-committed")).toHaveText("begin");
  await rawInput(field, "tiếng", "insertCompositionText", true);
  await field.dispatchEvent("compositionend", { data: "ng" });
  await rawInput(field, "tiếng", "insertText");
  await expect(page.getByTestId("ime-committed")).toHaveText("tiếng");
  expect(await page.evaluate(() => (window as any).__ime.values)).toEqual([
    "tiếng",
  ]);
  expect(await page.evaluate(() => (window as any).__ime.drafts)).toEqual([
    "tieesng",
    "tiếng",
  ]);
  await page.evaluate(() =>
    (window as any).__ime.replace("restored from saved draft"),
  );
  await expect(field).toHaveValue("restored from saved draft");
  await page.evaluate(() => (window as any).__ime.replace(""));
  await expect(field).toHaveValue("");
});

test("selection replacement and pasted text retain their exact characters and caret", async ({
  page,
}) => {
  await harness(page);
  const field = page.getByRole("textbox", {
    name: "Native editing",
    exact: true,
  });
  await field.focus();
  await rawInput(field, "học từ vựng", "insertFromPaste", false, 6);
  await field.evaluate((input: HTMLInputElement) =>
    input.setSelectionRange(4, 6),
  );
  await rawInput(field, "học English vựng", "insertReplacementText", false, 11);
  await page.evaluate(() => (window as any).__ime.rerender());
  await expect(page.getByTestId("ime-committed")).toHaveText(
    "học English vựng",
  );
  expect(
    await field.evaluate((input: HTMLInputElement) => input.selectionStart),
  ).toBe(11);
  await rawInput(field, "This is déjà vu.", "insertFromPaste");
  await expect(page.getByTestId("ime-committed")).toHaveText(
    "This is déjà vu.",
  );
});

test("blur/pagehide keep the latest native composition text instead of the older committed draft", async ({
  page,
}) => {
  await harness(page);
  const field = page.getByRole("textbox", {
    name: "Native editing",
    exact: true,
  });
  await field.focus();
  await field.dispatchEvent("compositionstart", { data: "" });
  await rawInput(field, "đang viết", "insertCompositionText", true);
  await field.blur();
  await expect(page.getByTestId("ime-committed")).toHaveText("đang viết");
  await field.dispatchEvent("compositionstart", { data: "" });
  await rawInput(field, "giữ nháp cuối", "insertCompositionText", true);
  await page.evaluate(() =>
    window.dispatchEvent(new PageTransitionEvent("pagehide")),
  );
  await expect(page.getByTestId("ime-committed")).toHaveText("giữ nháp cuối");
});

test("an external reset during composition wins without sending the previous buffer to the new owner", async ({
  page,
}) => {
  await harness(page);
  const field = page.getByRole("textbox", {
    name: "Native editing",
    exact: true,
  });
  await field.dispatchEvent("compositionstart", { data: "" });
  await rawInput(field, "old đang gõ", "insertCompositionText", true);
  await page.evaluate(() =>
    (window as any).__ime.replace("new saved question"),
  );
  await expect(page.getByTestId("ime-committed")).toHaveText(
    "new saved question",
  );
  await expect(field).toHaveValue("old đang gõ");
  await field.dispatchEvent("compositionend", { data: "gõ" });
  await expect(field).toHaveValue("new saved question");
  await rawInput(field, "old đang gõ", "insertText");
  await expect(field).toHaveValue("new saved question");
  expect(await page.evaluate(() => (window as any).__ime.values)).toEqual([]);
  await rawInput(field, "new saved question!", "insertText");
  await expect(page.getByTestId("ime-committed")).toHaveText(
    "new saved question!",
  );
});

test("a queued composition commit cannot call its owner after the field unmounts", async ({
  page,
}) => {
  await harness(page);
  const field = page.getByRole("textbox", {
    name: "Native editing",
    exact: true,
  });
  await field.dispatchEvent("compositionstart", { data: "" });
  await rawInput(
    field,
    "do not publish after unmount",
    "insertCompositionText",
    true,
  );
  await field.evaluate((element) => {
    element.dispatchEvent(
      new CompositionEvent("compositionend", {
        bubbles: true,
        data: "unmount",
      }),
    );
    (window as any).__ime.unmount();
  });
  expect(await page.evaluate(() => (window as any).__ime.values)).toEqual([]);
});

for (const width of [320, 1280])
  test(`grammar search accepts Vietnamese composition and replacement input at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 850 });
    await openFixture(page);
    await page
      .getByRole("button", { name: "Tra cứu ngữ pháp", exact: true })
      .click();
    const field = page.getByRole("searchbox", {
      name: "Tìm chủ điểm ngữ pháp",
      exact: true,
    });
    await expect(field).toBeVisible();
    const before = await page.locator(".grammar-card").count();
    await field.dispatchEvent("compositionstart", { data: "" });
    await rawInput(field, "bi dong", "insertCompositionText", true);
    await expect(field).toHaveValue("bi dong");
    expect(await page.locator(".grammar-card").count()).toBe(before);
    await rawInput(field, "bị động", "insertCompositionText", true);
    await field.dispatchEvent("compositionend", { data: "động" });
    await expect(
      page.locator('.grammar-card[data-grammar-id="passive"]'),
    ).toBeVisible();
    await expect(field).toHaveValue("bị động");
    await rawInput(field, "passive", "insertReplacementText");
    await expect(field).toHaveValue("passive");
    await expect(
      page.locator('.grammar-card[data-grammar-id="passive"]'),
    ).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(width);
  });

test("editor keeps IME Enter/Escape inside the composition and ordinary Escape closes only after commit", async ({
  page,
}) => {
  await openFixture(page);
  await page.getByRole("button", { name: "Kho từ", exact: true }).click();
  await page.locator(".word-card").click();
  await page.getByRole("button", { name: "Sửa mục từ", exact: true }).click();
  const field = page.getByRole("textbox", {
    name: "Nội dung mục từ",
    exact: true,
  });
  const original = await field.inputValue();
  const edited = original.replace(
    "meaning_vi: luyện tập",
    "meaning_vi: luyện tập tiếng Anh",
  );
  expect(edited).not.toBe(original);
  await field.dispatchEvent("compositionstart", { data: "" });
  await rawInput(field, edited, "insertCompositionText", true);
  for (const key of ["Enter", "Escape"]) {
    await field.dispatchEvent("keydown", {
      key,
      keyCode: 229,
      which: 229,
      isComposing: true,
      bubbles: true,
    });
    await expect(
      page.getByRole("heading", { name: "Biên tập mục từ", exact: true }),
    ).toBeVisible();
    await expect(field).toHaveValue(edited);
  }
  await field.dispatchEvent("compositionend", { data: "Anh" });
  await expect(field).toHaveValue(edited);
  await field.press("Escape");
  await expect(
    page.getByRole("heading", { name: "Biên tập mục từ", exact: true }),
  ).toHaveCount(0);
  const saved = await page.evaluate(async () => {
    const corePath = "/src/core.ts";
    const core = await import(/* @vite-ignore */ corePath);
    const state = await core.read();
    return {
      meaning: state.entries["ime-test"].word.meaning_vi,
      history: state.history,
    };
  });
  expect(saved).toEqual({ meaning: "luyện tập", history: [] });
});
