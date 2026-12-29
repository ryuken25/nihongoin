import { expect, test, type Page } from "@playwright/test";

import { PEMERAN } from "@/config/pemeran";
import { loadPracticeContent } from "@/content/practice-reader";
import type { Question } from "@/content/schema";
import { stripFurigana } from "@/lib/furigana";
import { createDefaultGuestState } from "@/lib/guest";
import { FIRST_PRACTICE_QUESTION_IDS } from "@/lib/practice";
import {
  answerAndContinue,
  answerAndContinueWithKeyboard,
  finishFirstPractice,
  seedCompletedGuest,
  startBasicOnboarding,
  waitForProgressSaved, pickStop, withoutLogin } from "./helpers";

const practiceContent = loadPracticeContent("n5");

function normalizeText(text: string): string {
  return stripFurigana(text).replace(/\s+/gu, " ").trim();
}

async function currentPracticeQuestion(page: Page): Promise<Question> {
  await expect(page).toHaveURL(/\/latihan\/sesi$/);
  await expect(page.getByRole("button", { name: "Cek jawaban" })).toBeVisible();
  const prompt = await page.locator("h1").first().evaluate((heading) => {
    const clone = heading.cloneNode(true) as HTMLElement;
    clone.querySelectorAll("rt, rp").forEach((element) => element.remove());
    return clone.textContent?.replace(/\s+/gu, " ").trim() ?? "";
  });
  const choiceTexts = await page.locator('[role="group"][aria-label="Pilihan jawaban"] button').evaluateAll((buttons) =>
    buttons.map((button) => {
      const clone = button.cloneNode(true) as HTMLElement;
      clone.querySelectorAll('[aria-hidden="true"], rt, rp').forEach((element) => element.remove());
      return clone.textContent?.replace(/\s+/gu, " ").trim() ?? "";
    }),
  );
  const visibleChoices = new Set(choiceTexts);
  const matches = practiceContent.questions.filter((question) => {
    if (normalizeText(question.prompt) !== prompt) return false;
    const expectedChoices = new Set(question.choices.map((choice) => normalizeText(choice.text ?? "")));
    return expectedChoices.size === visibleChoices.size
      && [...expectedChoices].every((choice) => visibleChoices.has(choice));
  });
  expect(matches, `Soal harus cocok tepat satu untuk prompt dan pilihan: ${prompt}; ${choiceTexts.join(" | ")}`).toHaveLength(1);
  return matches[0]!;
}

test("tamu menyelesaikan sambutan sampai latihan pertama", async ({ page }) => {
  await startBasicOnboarding(page);
  await finishFirstPractice(page);
  await page.getByRole("button", { name: "Kembali ke Belajar" }).click();
  await expect(page).toHaveURL(/\/belajar$/);
  await expect(page.getByRole("heading", { name: "Mau belajar apa hari ini?" })).toBeVisible();
  await expect(page.getByText(/5 soal dijawab/)).toBeVisible();
  await page.goto("/aku");
  await expect(page.getByText("Progres tersimpan", { exact: true })).toBeVisible();
});

test("tamu menutup lalu melanjutkan onboarding dan sesi latihan", async ({ context }) => {
  test.setTimeout(60000);
  let page = await context.newPage();
  await withoutLogin(page);
  await page.goto("/");
  await page.getByRole("button", { name: "Mulai belajar" }).click();
  await page.getByRole("button", { name: "JLPT N5" }).click();
  await page.getByRole("button", { name: "10 menit", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Mulai dari mana?" })).toBeVisible();
  await waitForProgressSaved(page);
  await page.close();

  page = await context.newPage();
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Mulai dari mana?" })).toBeVisible();
  await page.getByRole("button", { name: /Mulai dari dasar/ }).click();
  await answerAndContinue(page);
  await expect(page.getByText("Soal 2 dari 5", { exact: true })).toBeVisible();
  await waitForProgressSaved(page);
  await page.close();

  page = await context.newPage();
  await page.goto("/latihan/sesi");
  await expect(page.getByText("Soal 2 dari 5", { exact: true })).toBeVisible();
  for (let index = 0; index < 4; index += 1) {
    await expect(page.getByText(`Soal ${index + 2} dari 5`, { exact: true })).toBeVisible();
    await answerAndContinue(page);
  }
  await expect(page.getByText("Latihan selesai", { exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: /dari 5 benar/ })).toBeVisible();
});

test("tamu bisa langsung melihat isi app dan membuka tab lain", async ({ page }) => {
  await withoutLogin(page);
  await page.goto("/");
  await page.getByRole("button", { name: "Mulai belajar" }).click();
  await page.getByRole("button", { name: "JLPT N5" }).click();
  await page.getByRole("button", { name: "10 menit", exact: true }).click();
  await page.goto("/belajar");
  await expect(page.getByRole("heading", { name: "Mau belajar apa hari ini?" })).toBeVisible();

  await page.goto("/");
  await page.getByRole("button", { name: /Lewati dulu, lihat isi app/ }).click();
  await expect(page).toHaveURL(/\/belajar$/);
  await page.getByRole("link", { name: "Aku", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Progres dan pengaturan" })).toBeVisible();
});

test("latihan pertama bisa ditinggalkan lalu dilanjutkan dari Belajar", async ({ page }) => {
  await startBasicOnboarding(page);
  await answerAndContinue(page);
  await expect(page.getByText("Soal 2 dari 5", { exact: true })).toBeVisible();
  await waitForProgressSaved(page);
  await page.getByRole("button", { name: "Simpan dan keluar" }).click();
  await expect(page).toHaveURL(/\/belajar$/);
  await expect(page.getByRole("heading", { name: "Sesi masih tersimpan" })).toBeVisible();
  await page.reload();
  await page.getByRole("button", { name: /Lanjutkan sesi/ }).click();
  await expect(page).toHaveURL(/\/latihan\/sesi$/);
  await expect(page.getByText("Soal 2 dari 5", { exact: true })).toBeVisible();
});

test("cek level bisa ditinggalkan tanpa mengunci tab lain", async ({ page }) => {
  await withoutLogin(page);
  await page.goto("/");
  await page.getByRole("button", { name: "Mulai belajar" }).click();
  await page.getByRole("button", { name: "JLPT N5" }).click();
  await page.getByRole("button", { name: "10 menit", exact: true }).click();
  await page.getByRole("button", { name: /Cek level/ }).click();
  await page.locator('[role="group"][aria-label="Pilihan cek level"] button').first().click();
  await page.getByRole("button", { name: "Soal berikutnya" }).click();
  await expect(page.getByText("Cek level, soal 2 dari 12", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Simpan dan keluar" }).click();
  await expect(page).toHaveURL(/\/belajar$/);
  await page.goto("/aku");
  await expect(page.getByRole("heading", { name: "Progres dan pengaturan" })).toBeVisible();
});

test("data tamu lama langsung terbuka dengan sesi yang sama", async ({ page }) => {
  const initial = createDefaultGuestState();
  await seedCompletedGuest(page, {
    onboarding: {
      ...initial.onboarding,
      step: "first_practice",
      targetMinutes: 10,
      startMode: "basic",
    },
    activeSession: {
      id: "sesi-pertama-lama",
      seed: "sesi-pertama-lama",
      exam: "n5",
      questionIds: [...FIRST_PRACTICE_QUESTION_IDS],
      currentIndex: 1,
      answers: { [FIRST_PRACTICE_QUESTION_IDS[0]!]: { choiceIndex: 0, correct: true } },
      startedAt: "2026-01-01T08:00:00",
      firstPractice: true,
    },
  });
  await page.goto("/");
  await expect(page).toHaveURL(/\/belajar$/);
  await expect(page.getByRole("heading", { name: "Sesi masih tersimpan" })).toBeVisible();
  await expect(page.getByText("Sesi belum selesai", { exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: /Lanjutkan sesi/ }).click();
  await expect(page.getByText("Soal 2 dari 5", { exact: true })).toBeVisible();
});

test("seluruh sesi latihan dapat diselesaikan dengan keyboard saja", async ({ page }) => {
  await startBasicOnboarding(page);
  for (let index = 0; index < 5; index += 1) {
    await answerAndContinueWithKeyboard(page);
  }
  await expect(page.getByText("Latihan selesai", { exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: /dari 5 benar/ })).toBeVisible();
});

test("bagian audio hanya tampil dengan berkas dan tanpa transkrip sebelum dicek", async ({ page }) => {
  await startBasicOnboarding(page);
  await finishFirstPractice(page);
  await page.getByRole("button", { name: "Kembali ke Belajar" }).click();
  await page.goto("/latihan");
  await pickStop(page, "Jenis soal", "listening_quick_response");
  await page.getByRole("button", { name: "Mulai latihan" }).click();

  const question = await currentPracticeQuestion(page);
  const progress = page.getByRole("progressbar", { name: "Progres sesi latihan" });
  const total = Number(await progress.getAttribute("aria-valuemax"));
  expect(total).toBeGreaterThan(0);
  const hasAudio = question.audioSegments.some((segment) => Boolean(segment.audioSrc));
  await expect(page.getByText(/Placeholder audio development/)).toHaveCount(0);
  await expect(page.getByRole("button", { name: /Putar audio/ })).toHaveCount(hasAudio ? 1 : 0);
  if (hasAudio) {
    for (const segment of question.audioSegments) {
      await expect(page.getByRole("img", { name: `Potret ${PEMERAN[segment.speaker].name}` })).toBeVisible();
    }
  }
  await expect(page.getByText("Transkrip dan bacaan audio")).toHaveCount(0);
  for (let index = 0; index < total; index += 1) {
    await page.locator('[role="group"][aria-label="Pilihan jawaban"] button').first().click();
    await page.getByRole("button", { name: "Cek jawaban" }).click();
    if (index === 0) await expect(page.getByText("Transkrip dan bacaan audio")).toHaveCount(hasAudio ? 1 : 0);
    await page.getByRole("button", { name: /Soal berikutnya|Lihat hasil/ }).click();
  }
  await expect(page.getByRole("heading", { name: new RegExp(`dari ${total} benar`) })).toBeVisible();
});

test("status simpan menunggu adanya progres", async ({ page }) => {
  await withoutLogin(page);
  await page.goto("/");
  await expect(page.getByText("Progres tersimpan", { exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "Mulai belajar" }).click();
  await waitForProgressSaved(page);
});

test("panel memperlihatkan pilihan dan kedua jawaban saat salah", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await startBasicOnboarding(page);
  const progress = page.getByRole("progressbar", { name: "Progres sesi latihan" });
  await expect(progress).toHaveAttribute("aria-valuenow", "0");
  await expect(page.locator("[data-genkouyoushi]")).toHaveCount(0);

  const choices = page.locator('[role="group"][aria-label="Pilihan jawaban"] button');
  const question = await currentPracticeQuestion(page);
  const wrongIndex = question.choices.findIndex((_, index) => index !== question.answerIndex);
  const correctText = question.choices[question.answerIndex]!.text!;
  const wrongText = question.choices[wrongIndex]!.text!;
  await choices.nth(wrongIndex).click();
  await page.getByRole("button", { name: "Cek jawaban" }).click();
  const panel = page.getByRole("dialog", { name: "Pembahasan" });
  await expect(panel).toBeVisible();
  await expect(panel).not.toHaveAttribute("aria-modal", "true");
  await expect(page.locator("[data-panel-overlay]")).toHaveCount(0);
  await expect(panel.locator("[data-genkouyoushi]")).toBeVisible();
  await expect(panel).toContainText(`Belum tepat, yang benar ${correctText}`);
  await expect(panel).toContainText(`Jawabanmu ${wrongText}`);
  await expect(progress).toHaveAttribute("aria-valuenow", "1");
  await expect.poll(async () => {
    const visible = await Promise.all(
      [wrongIndex, question.answerIndex].map((index) => choices.nth(index).boundingBox()),
    );
    const panelBox = await panel.boundingBox();
    return Boolean(
      panelBox
      && visible.every((choice) => choice && choice.y >= 0 && choice.y + choice.height <= panelBox.y),
    );
  }).toBe(true);
  await expect.poll(() => panel.locator("[data-panel-scroll]").evaluate((element) => element.scrollHeight > element.clientHeight)).toBe(true);

  const panelBox = await panel.boundingBox();
  expect(panelBox!.height).toBeLessThanOrEqual(640 * 0.55 + 1);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.mouse.move(180, 100);
  await page.mouse.wheel(0, 240);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
});

test("tombol berikutnya menempel di panel panjang pada 390x844", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await startBasicOnboarding(page);
  await finishFirstPractice(page);
  await page.getByRole("button", { name: "Kembali ke Belajar" }).click();
  await page.goto("/latihan");
  await pickStop(page, "Jenis soal", "listening_task");
  await page.getByRole("button", { name: "20 soal" }).click();
  await page.getByRole("button", { name: "Mulai latihan" }).click();
  await page.locator('[role="group"][aria-label="Pilihan jawaban"] button').first().click();
  await page.getByRole("button", { name: "Cek jawaban" }).click();
  const panel = page.getByRole("dialog", { name: "Pembahasan" });
  await panel.getByText("Kenapa pilihan lain salah").click();
  const transcript = panel.getByText("Transkrip dan bacaan audio");
  if (await transcript.count()) await transcript.click();
  const next = panel.getByRole("button", { name: "Soal berikutnya" });
  await expect(next).toBeVisible();
  const buttonBox = await next.boundingBox();
  const panelBox = await panel.boundingBox();
  expect(buttonBox).not.toBeNull();
  expect(panelBox).not.toBeNull();
  expect(panelBox!.height).toBeLessThanOrEqual(844 * 0.55 + 1);
  expect(buttonBox!.y + buttonBox!.height).toBeLessThanOrEqual(panelBox!.y + panelBox!.height);
  await expect.poll(() => panel.locator("[data-panel-scroll]").evaluate((element) => element.scrollHeight > element.clientHeight)).toBe(true);
});

test("jawaban bertitik Jepang tidak mendapat titik kedua", async ({ page }) => {
  await startBasicOnboarding(page);
  await finishFirstPractice(page);
  await page.getByRole("button", { name: "Kembali ke Belajar" }).click();
  await page.goto("/latihan");
  await pickStop(page, "Jenis soal", "reading_short");
  await page.getByRole("button", { name: "Mulai latihan" }).click();
  let question = await currentPracticeQuestion(page);
  const readingCount = practiceContent.questions.filter((item) => item.type === "reading_short").length;
  for (let index = 0; index < readingCount && !question.choices[question.answerIndex]!.text?.endsWith("。"); index += 1) {
    await answerAndContinue(page);
    question = await currentPracticeQuestion(page);
  }
  const correctText = question.choices[question.answerIndex]!.text!;
  expect(correctText).toMatch(/。$/u);
  await page.locator('[role="group"][aria-label="Pilihan jawaban"] button').nth((question.answerIndex + 1) % question.choices.length).click();
  await page.getByRole("button", { name: "Cek jawaban" }).click();
  const panel = page.getByRole("dialog", { name: "Pembahasan" });
  await expect(panel).toContainText(`yang benar ${correctText}`);
  await expect(panel).not.toContainText("。.");
});

test("footer panjang tidak tampil pada langkah onboarding", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Nihongoin", exact: true })).toBeVisible();
  await expect(page.getByText(/Nihongoin tidak terafiliasi dengan Japan Foundation/)).toHaveCount(0);
});

test("hasil tanpa genkouyoushi memakai hanamaru tinta dan footer sejajar", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await startBasicOnboarding(page);
  for (const answerIndex of [0, 2, 1, 0, 0]) {
    await page.locator('[role="group"][aria-label="Pilihan jawaban"] button').nth(answerIndex).click();
    await page.getByRole("button", { name: "Cek jawaban" }).click();
    await page.getByRole("button", { name: /Soal berikutnya|Lihat hasil/ }).click();
  }
  await expect(page.getByText("Latihan selesai", { exact: true })).toBeVisible();
  await expect(page.locator("[data-genkouyoushi]")).toHaveCount(0);
  const hanamaru = page.getByRole("img", { name: "Hanamaru" });
  await expect(hanamaru).toBeVisible();
  await expect(hanamaru).toHaveAttribute("fill", "none");
  await expect(hanamaru).toHaveCSS("color", "rgb(209, 75, 67)");
  await expect(hanamaru.locator("path")).toHaveCount(2);
  await expect(hanamaru.locator("circle, ellipse")).toHaveCount(0);

  await page.getByRole("button", { name: "Kembali ke Belajar" }).click();
  await expect(page.getByRole("heading", { name: "Mau belajar apa hari ini?" })).toBeVisible();
  const heading = await page.getByRole("region", { name: "Progres hari ini" }).boundingBox();
  const footerText = await page.getByText(/Nihongoin tidak terafiliasi dengan Japan Foundation/).boundingBox();
  expect(heading).not.toBeNull();
  expect(footerText).not.toBeNull();
  expect(Math.abs(heading!.x - footerText!.x)).toBeLessThanOrEqual(1);
});
