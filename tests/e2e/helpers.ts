import { expect, type Locator, type Page } from "@playwright/test";

import { createDefaultGuestState, type GuestState } from "@/lib/guest";

export const e2eBaseURL = `http://127.0.0.1:${process.env.E2E_PORT ?? 3100}`;

/** Judul semua selingan di sesi latihan. */
export const interludeHeading = /^(Pasangkan kata dengan artinya|Cocokkan kata|Dengar lalu susun|Urutkan kartunya|Balas chat|Tulis .)$/u;
/** Selingan yang di tes cukup dilewati. */
export const skippedInterludeHeading = /^(Cocokkan kata|Dengar lalu susun|Tulis .)$/u;

/** Pura-pura server tanpa cara masuk, supaya tes yang tidak menguji akun langsung sampai ke isi app. */
export async function withoutLogin(page: Page) {
  await page.context().route("**/api/auth/session", (route) => route.fulfill({ json: { user: null, capabilities: { email: false, google: false } } }));
}

/** Kembalikan status akun yang asli sebelum masuk. */
export async function withLogin(page: Page) {
  await page.context().unroute("**/api/auth/session");
}

export async function startBasicOnboarding(page: Page) {
  await withoutLogin(page);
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

export async function tabTo(page: Page, locator: Locator) {
  for (let index = 0; index < 45; index += 1) {
    if (await locator.evaluate((element) => element === document.activeElement)) {
      return;
    }
    await page.keyboard.press("Tab");
  }
  throw new Error("Elemen tidak dapat dicapai dengan keyboard");
}

export async function activateWithKeyboard(page: Page, locator: Locator) {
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
  await expect(page.locator("html")).toHaveAttribute("data-saving", "false");
  await expect(page.getByText("Penyimpanan gagal", { exact: true })).toHaveCount(0);
}

export function completedGuestState(overrides: Partial<GuestState> = {}): GuestState {
  const base = createDefaultGuestState();
  return {
    ...base,
    ...overrides,
    onboarding: {
      ...base.onboarding,
      step: "complete",
      targetMinutes: 5,
      startMode: "basic",
      ...overrides.onboarding,
    },
    settings: { ...base.settings, ...overrides.settings },
  };
}

export async function seedGuestState(page: Page, state: GuestState) {
  await withoutLogin(page);
  await page.goto("/dev/komponen");
  await page.evaluate(async (guestState) => {
    const database = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open("nihongoin-guest", 2);
      request.onupgradeneeded = () => {
        if (!request.result.objectStoreNames.contains("guest")) request.result.createObjectStore("guest");
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction("guest", "readwrite");
      transaction.objectStore("guest").put(guestState, "state");
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error);
    });
    database.close();
  }, state);
}

export async function seedCompletedGuest(page: Page, overrides: Partial<GuestState> = {}) {
  await seedGuestState(page, completedGuestState(overrides));
}

/** Buka peta jalur, lalu pilih satu pemberhentian. */
export async function pickStop(page: Page, label: string, id: string) {
  await page.getByRole("button", { name: new RegExp(`^${label}`) }).click();
  await page.getByRole("dialog").locator(`[data-stop="${id}"]`).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
}
