import { expect, test } from "@playwright/test";

import { loadDevSamples } from "@/dev/load-dev-samples";
import { activateWithKeyboard, expectNoHorizontalOverflow, seedCompletedGuest } from "./helpers";

const samples = loadDevSamples();

test("urutkan dan balas-chat dapat dipakai dengan keyboard", async ({ page }) => {
  await page.goto("/dev/komponen");
  const orderSection = page.getByRole("heading", { name: "Urutkan", exact: true }).locator("..");
  const orderList = orderSection.getByRole("list", { name: "Urutan kartu" });
  const textById = new Map(samples.ordering.items.map((item) => [item.id, item.text]));

  for (let targetIndex = 0; targetIndex < samples.ordering.correctOrder.length; targetIndex += 1) {
    const id = samples.ordering.correctOrder[targetIndex]!;
    const currentIds = await orderList.locator("[data-order-id]").evaluateAll((elements) =>
      elements.map((element) => element.getAttribute("data-order-id")),
    );
    const currentIndex = currentIds.indexOf(id);
    const button = orderSection.getByRole("button", {
      name: `Pindahkan ${textById.get(id)} ke atas`,
      exact: true,
    });
    for (let index = currentIndex; index > targetIndex; index -= 1) {
      await activateWithKeyboard(page, button);
    }
  }
  await activateWithKeyboard(page, orderSection.getByRole("button", { name: "Cek urutan" }));
  await expect(orderSection.getByRole("status")).toHaveText("Urutannya sudah cocok.");

  const chatSection = page.getByRole("heading", { name: "Balas chat", exact: true }).locator("..");
  for (let turn = 1; turn <= 3; turn += 1) {
    const choices = chatSection.getByRole("group", { name: `Pilihan balasan untuk giliran ${turn}` });
    await activateWithKeyboard(page, choices.getByRole("button").first());
  }
  await expect(chatSection.getByRole("log", { name: "Chat dengan tokoh" }).locator("li")).toHaveCount(6);
  await expect(chatSection.getByRole("status")).toHaveText("Chat selesai. Tiga balasan sudah terkirim.");
});

test("lima motif stempel terbaca pada 64px dan berubah bersama tema", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 900 });
  await page.goto("/dev/komponen");
  const stamps = page.getByRole("img", { name: /^Stempel / });
  await expect(stamps).toHaveCount(5);
  for (const stamp of await stamps.all()) {
    const box = await stamp.boundingBox();
    expect(box?.width).toBe(64);
    expect(box?.height).toBe(64);
  }
  const first = stamps.first();
  const lightColor = await first.evaluate((element) => getComputedStyle(element).color);
  await page.getByRole("button", { name: "Tema gelap" }).click();
  const darkColor = await first.evaluate((element) => getComputedStyle(element).color);
  expect(darkColor).not.toBe(lightColor);

  const section = page.getByRole("heading", { name: "Dialog dan stempel" }).locator("..");
  await expect(section.locator('img[src="/pemeran/raka.webp"]')).toBeVisible();
  await expect(section.locator('img[src="/pemeran/misaki.webp"]')).toBeVisible();
  await expectNoHorizontalOverflow(page);
});

test("tab Aku menampilkan stempel dari data cerita", async ({ page }) => {
  const lessonId = "n5/baru-sampai/belanja-konbini";
  await seedCompletedGuest(page, {
    stamps: {
      [lessonId]: {
        id: "hanko-konbini",
        lessonId,
        earnedAt: "2026-01-10T08:00:00.000Z",
      },
    },
  });
  await page.goto("/aku");
  await expect(page.getByRole("heading", { name: "Buku stempel" })).toBeVisible();
  await expect(page.getByRole("img", { name: "Stempel コンビニ" })).toBeVisible();
  await expect(page.getByText("Malam pertama di konbini", { exact: true })).toBeVisible();
});

test("kartu keenam Janjian dan Naik kereta tidak menampilkan furigana mentah", async ({ page }) => {
  const levels = ["janjian", "naik-kereta"] as const;
  await seedCompletedGuest(page, {
    lessonProgress: Object.fromEntries(levels.map((level) => [
      `n5/baru-sampai/${level}`,
      { cardIndex: 5, updatedAt: "2026-01-10T08:00:00.000Z", completedAt: null },
    ])),
  });

  for (const level of levels) {
    await page.goto(`/belajar/n5/baru-sampai/${level}/materi`);
    await expect(page.getByText("Kartu 6 dari 6", { exact: true }).filter({ visible: true })).toHaveCount(1);
    expect(await page.locator("body").innerText()).not.toMatch(/\{[^{}|]*\|[^{}]*\}/);
  }
});
