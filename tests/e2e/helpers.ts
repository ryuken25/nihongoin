import { expect, type Locator, type Page } from "@playwright/test";

export async function startBasicOnboarding(page: Page) {
  await page.goto("/");
  await page.getByRole("button", { name: "Mulai belajar" }).click();
  await page.getByRole("button", { name: "JLPT N5" }).click();
  await page.getByRole("button", { name: "5 menit", exact: true }).click();
  await page.getByRole("button", { name: /Mulai dari dasar/ }).click();
  await expect(page).toHaveURL(/\/latihan\/sesi$/);
  await expect(page.getByRole("button", { name: "Cek jawaban" })).toBeVisible();
}

export async function answerAndContinue(page: Page) {
  await page.locator('[role="group"][aria-label="Pilihan jawaban"] button').first().click();
  await page.getByRole("button", { name: "Cek jawaban" }).click();
  await expect(page.getByRole("dialog", { name: "Pembahasan" })).toBeVisible();
  await page.getByRole("button", { name: /Soal berikutnya|Lihat hasil/ }).click();
}

export async function finishFirstPractice(page: Page) {
  for (let index = 0; index < 5; index += 1) {
    await answerAndContinue(page);
  }
  await expect(page.getByText("Latihan selesai", { exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: /dari 5 benar/ })).toBeVisible();
}

async function tabTo(page: Page, locator: Locator) {
  for (let index = 0; index < 45; index += 1) {
    if (await locator.evaluate((element) => element === document.activeElement)) {
      return;
    }
    await page.keyboard.press("Tab");
  }
  throw new Error("Elemen tidak dapat dicapai dengan keyboard");
}

async function activateWithKeyboard(page: Page, locator: Locator) {
  await tabTo(page, locator);
  await page.keyboard.press("Enter");
}

export async function answerAndContinueWithKeyboard(page: Page) {
  const firstChoice = page.locator('[role="group"][aria-label="Pilihan jawaban"] button').first();
  await activateWithKeyboard(page, firstChoice);
  await expect(firstChoice).toHaveAttribute("aria-pressed", "true");
  await activateWithKeyboard(page, page.getByRole("button", { name: "Cek jawaban" }));
  const panel = page.getByRole("dialog", { name: "Pembahasan" });
  await expect(panel).toBeVisible();
  await expect(panel).toBeFocused();
  await activateWithKeyboard(page, page.getByRole("button", { name: /Soal berikutnya|Lihat hasil/ }));
}

export async function expectNoHorizontalOverflow(page: Page) {
  await page.evaluate(() => document.fonts.ready);
  const sizes = await page.evaluate(() => ({
    documentScrollWidth: document.documentElement.scrollWidth,
    documentClientWidth: document.documentElement.clientWidth,
    bodyScrollWidth: document.body.scrollWidth,
  }));
  expect(sizes.documentScrollWidth).toBeLessThanOrEqual(sizes.documentClientWidth);
  expect(sizes.bodyScrollWidth).toBeLessThanOrEqual(sizes.documentClientWidth);
}

export async function waitForProgressSaved(page: Page) {
  await expect(page.getByText("Progres tersimpan", { exact: true })).toBeVisible();
}
