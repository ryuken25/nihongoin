import { expect, test, type Page } from "@playwright/test";

import type { GuestState } from "@/lib/guest";
import { completedGuestState, seedGuestState, waitForProgressSaved } from "./helpers";

const now = "2026-01-10T08:00:00.000Z";

function sessionState(): GuestState {
  return completedGuestState({
    activeSession: {
      id: "sesi-dua-tab",
      exam: "n5",
      questionIds: ["n5-konbini-001", "n5-konbini-002"],
      currentIndex: 0,
      answers: {},
      startedAt: now,
      seed: "sesi-dua-tab",
      firstPractice: false,
    },
  });
}

async function stored(page: Page) {
  return page.evaluate(async () => {
    const database = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open("nihongoin-guest");
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    const state = await new Promise<{ practiceAttempts: unknown[]; settings: { story: boolean } }>((resolve, reject) => {
      const request = database.transaction("guest").objectStore("guest").get("state");
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    database.close();
    return { attempts: state.practiceAttempts.length, story: state.settings.story };
  });
}

async function answerOne(page: Page) {
  await page.getByRole("group", { name: "Pilihan jawaban" }).getByRole("button").first().click();
  await page.getByRole("button", { name: "Cek jawaban", exact: true }).click();
  await expect(page.getByRole("dialog", { name: "Pembahasan" })).toBeVisible();
  await waitForProgressSaved(page);
}

test("dua tab yang terbuka bersamaan tidak saling menghapus progres", async ({ page, context }) => {
  await seedGuestState(page, sessionState());
  const other = await context.newPage();
  await other.goto("/aku");
  const story = other.getByRole("checkbox", { name: "Tampilkan cerita Raka" });
  await expect(story).toBeChecked();

  await page.goto("/latihan/sesi");
  await answerOne(page);
  await story.uncheck();
  await waitForProgressSaved(other);

  await expect.poll(() => stored(other)).toEqual({ attempts: 1, story: false });
  await page.getByRole("button", { name: /Soal berikutnya/ }).click();
  await answerOne(page);
  await expect.poll(() => stored(page)).toEqual({ attempts: 2, story: false });
});

test("progres lama tidak ditimpa saat penyimpanan gagal dibaca", async ({ page, context }) => {
  await seedGuestState(page, sessionState());
  await page.goto("/latihan/sesi");
  await answerOne(page);

  const broken = await context.newPage();
  await broken.addInitScript(() => {
    const original = IDBObjectStore.prototype.get;
    Object.assign(window, { bacaGagal: true });
    IDBObjectStore.prototype.get = function get(this: IDBObjectStore, key: IDBValidKey) {
      if ((window as unknown as { bacaGagal: boolean }).bacaGagal) throw new DOMException("Rusak", "UnknownError");
      return original.call(this, key);
    } as typeof original;
  });
  await broken.goto("/");
  await broken.waitForTimeout(2500);
  await broken.evaluate(() => Object.assign(window, { bacaGagal: false }));
  const start = broken.getByRole("button", { name: "Mulai belajar" });
  if (await start.isVisible().catch(() => false)) await start.click();
  await broken.waitForTimeout(500);
  expect((await stored(broken)).attempts).toBe(1);
});

test("simulasi yang gagal dimuat bisa dicoba lagi tanpa kehilangan jawaban", async ({ page }) => {
  await seedGuestState(page, completedGuestState());
  await page.goto("/ujian");
  await page.getByRole("button", { name: "Mulai simulasi mini" }).click();
  await page.getByRole("button", { name: "Mulai simulasi", exact: true }).click();
  const choice = page.getByRole("group", { name: "Pilihan jawaban simulasi" }).getByRole("button").first();
  await choice.click();
  await expect(page.getByText("Jawaban tersimpan", { exact: true })).toBeVisible();

  await page.route("**/api/mock/session", (route) => route.abort());
  await page.reload();
  await expect(page.getByRole("heading", { name: "Simulasi belum bisa dibuka" })).toBeVisible({ timeout: 15_000 });
  await page.unroute("**/api/mock/session");
  await page.getByRole("button", { name: "Coba lagi" }).click();
  await expect(choice).toHaveAttribute("aria-pressed", "true");
});
