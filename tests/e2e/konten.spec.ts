import { expect, test } from "@playwright/test";

import { loadPracticeContent } from "@/content/practice-reader";
import { createDefaultGuestState } from "@/lib/guest";
import { seedCompletedGuest } from "./helpers";

test("paket yang gagal dimuat bisa dicoba lagi tanpa memuat ujian lain", async ({ page }) => {
  const initial = createDefaultGuestState();
  await seedCompletedGuest(page, {
    onboarding: { ...initial.onboarding, exam: "n3", step: "complete", targetMinutes: 5 },
  });
  const requests: string[] = [];
  page.on("request", (request) => {
    const pathname = new URL(request.url()).pathname;
    if (pathname.startsWith("/konten/")) requests.push(pathname);
  });
  await page.route("/konten/n3", (route) => route.abort("failed"));
  await page.goto("/latihan");
  await expect(page.getByText("Soal belum bisa dimuat. Cek internetmu, lalu coba lagi.", { exact: true })).toBeVisible();
  await page.unroute("/konten/n3");
  await page.getByRole("button", { name: "Coba lagi", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Atur latihan" })).toBeVisible();
  await expect(page.getByText(/soal tersedia untuk pilihan ini/)).toContainText("Kamu akan mengerjakan 5 soal");
  expect(requests).toEqual(["/konten/n3", "/konten/n3"]);
  await page.getByRole("link", { name: "Belajar", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Mau belajar apa hari ini?" })).toBeVisible();
  await page.getByRole("link", { name: "Aku", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Progres dan pengaturan" })).toBeVisible();
  expect(requests).toEqual(["/konten/n3", "/konten/n3"]);
});

test("sesi tersimpan memakai paket exam sesi, bukan pilihan terbaru", async ({ page }) => {
  const initial = createDefaultGuestState();
  const questions = loadPracticeContent("n3").questions.slice(0, 5);
  await seedCompletedGuest(page, {
    onboarding: { ...initial.onboarding, exam: "n5", step: "complete", targetMinutes: 5 },
    activeSession: {
      id: "sesi-n3-lama",
      seed: "sesi-n3-lama",
      exam: "n3",
      questionIds: questions.map((question) => question.id),
      currentIndex: 0,
      answers: {},
      startedAt: "2026-01-01T00:00:00.000Z",
      firstPractice: false,
    },
  });
  const requests: string[] = [];
  page.on("request", (request) => {
    const pathname = new URL(request.url()).pathname;
    if (pathname.startsWith("/konten/")) requests.push(pathname);
  });
  await page.goto("/latihan/sesi");
  await expect(page.locator("[data-question-id]")).toHaveAttribute("data-question-id", questions[0]!.id);
  expect(requests).toEqual(["/konten/n3"]);
});
