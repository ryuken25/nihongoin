import { expect, test, type Page } from "@playwright/test";

import { expectNoHorizontalOverflow, seedCompletedGuest } from "./helpers";

async function box(page: Page, selector: string) {
  const result = await page.locator(selector).first().boundingBox();
  expect(result).not.toBeNull();
  return result!;
}

function sessionWith(questionIds: string[]) {
  return {
    activeSession: {
      id: "sesi-desktop",
      seed: "sesi-desktop",
      exam: "n5" as const,
      questionIds,
      currentIndex: 0,
      answers: {},
      startedAt: "2026-01-10T08:00:00.000Z",
      firstPractice: false,
    },
  };
}

test("menu ada di samping pada layar lebar dan di bawah pada HP", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await seedCompletedGuest(page);
  await page.goto("/belajar");
  await expect(page.getByRole("heading", { name: "Mau belajar apa hari ini?" })).toBeVisible();
  const nav = 'nav[aria-label="Navigasi utama"]';
  const side = await box(page, nav);
  const heading = await page.getByRole("heading", { name: "Mau belajar apa hari ini?" }).boundingBox();
  expect(side.x + side.width).toBeLessThan(heading!.x);
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  expect((await box(page, nav)).y).toBeCloseTo(side.y, 0);
  await page.getByRole("link", { name: "Latihan", exact: true }).click();
  await expect(page.getByRole("link", { name: "Latihan", exact: true })).toHaveAttribute("aria-current", "page");

  await page.setViewportSize({ width: 390, height: 844 });
  const bottom = await box(page, nav);
  expect(bottom.y + bottom.height).toBeCloseTo(844, 0);
  expect(bottom.width).toBe(390);
});

test("pembahasan muncul di samping soal dan sesi bisa dikerjakan dari keyboard", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await seedCompletedGuest(page, sessionWith(["n5-konbini-001", "n5-konbini-002"]));
  await page.goto("/latihan/sesi");
  const choices = page.getByRole("group", { name: "Pilihan jawaban" }).getByRole("button");
  await expect(choices.first()).toBeVisible();

  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog", { name: "Pembahasan" })).toHaveCount(0);
  await page.keyboard.press("2");
  await expect(choices.nth(1)).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("3");
  await expect(choices.nth(2)).toHaveAttribute("aria-pressed", "true");
  await expect(choices.nth(1)).toHaveAttribute("aria-pressed", "false");
  await page.keyboard.press("Enter");

  const panel = page.getByRole("dialog", { name: "Pembahasan" });
  await expect(panel).toBeVisible();
  const panelBox = await panel.boundingBox();
  const choiceBox = await choices.first().boundingBox();
  expect(panelBox!.x).toBeGreaterThan(choiceBox!.x + choiceBox!.width);
  await expect(page.getByRole("button", { name: "Soal berikutnya" })).toBeInViewport();
  await page.keyboard.press("1");
  await expect(choices.nth(2)).toHaveAttribute("aria-pressed", "true");

  await page.keyboard.press("Enter");
  await expect(page.locator('[data-question-id="n5-konbini-002"]')).toBeVisible();
  await expect(panel).toHaveCount(0);
});

for (const width of [1024, 1440, 1920]) {
  test(`bacaan ada di samping soal di lebar ${width}`, async ({ page, request }) => {
    const content = await (await request.get("/konten/n5")).json().catch(() => null) as { questions: { id: string; stimulusId?: string }[] } | null;
    expect(content).not.toBeNull();
    const reading = content!.questions.find((question) => question.stimulusId)!;
    await page.setViewportSize({ width, height: 800 });
    await seedCompletedGuest(page, sessionWith([reading.id]));
    await page.goto("/latihan/sesi");
    const text = await box(page, "[data-reading]");
    const firstChoice = page.getByRole("group", { name: "Pilihan jawaban" }).getByRole("button").first();
    const choice = await firstChoice.boundingBox();
    expect(text.x + text.width).toBeLessThan(choice!.x);
    await expectNoHorizontalOverflow(page);
    await firstChoice.click();
    await page.getByRole("button", { name: "Cek jawaban" }).click();
    await expect(page.getByRole("button", { name: "Lihat hasil" })).toBeInViewport();
    await expect(page.locator("[data-reading]")).toBeInViewport();
    await expectNoHorizontalOverflow(page);
  });
}
