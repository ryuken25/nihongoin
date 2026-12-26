import { readFileSync } from "node:fs";
import path from "node:path";
import { expect, test, type Page } from "@playwright/test";

import { questionSchema, type Question } from "@/content/schema";
import { assertSafePreSubmission, scanMockSecretMarkers } from "../../scripts/mock-secret-scan";
import { finishFirstPractice, startBasicOnboarding } from "./helpers";

// APIRequestContext tidak menambahkan Origin otomatis seperti fetch di browser.
test.use({ extraHTTPHeaders: { Origin: "http://127.0.0.1:3100" } });

const questions = (["n5", "jft"] as const).flatMap((exam) => {
  const raw: unknown = JSON.parse(readFileSync(path.join(process.cwd(), "content", "mock", exam, "questions.json"), "utf8"));
  return (raw as unknown[]).map((item) => questionSchema.parse(item));
}) as Question[];

async function openMock(page: Page, exam: "n5" | "jft") {
  await startBasicOnboarding(page);
  await finishFirstPractice(page);
  await page.getByRole("button", { name: "Kembali ke Belajar" }).click();
  if (exam === "jft") {
    await page.getByLabel("Pilih ujian").selectOption("jft");
    await expect(page.getByLabel("Pilih ujian")).toHaveValue("jft");
  }
  await page.request.post("/api/dev/mock-clock", { data: { reset: true } });
  await page.goto("/ujian");
  await page.getByRole("button", { name: "Mulai simulasi mini" }).click();
  await page.getByRole("button", { name: "Mulai simulasi", exact: true }).click();
  await expect(page.getByText("Tersimpan di server", { exact: true })).toBeVisible();
}

async function choose(page: Page, answerIndex: number | null) {
  if (answerIndex === null) return;
  const choice = page.locator('[role="group"][aria-label="Pilihan jawaban simulasi"] button').nth(answerIndex);
  await choice.click();
  await expect(choice).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText("Tersimpan di server", { exact: true })).toBeVisible();
}

test("alur penuh N5 bertahan setelah refresh dan menyimpan riwayat perangkat", async ({ page }) => {
  test.setTimeout(120_000);
  await openMock(page, "n5");
  const answers = [0, null, 1, 3, 1, 2, 2, 0, 3, 0, 2, 1];
  for (let index = 0; index < answers.length; index += 1) {
    if (index === 0) {
      await page.getByRole("button", { name: "Tandai untuk dilihat lagi" }).click();
      await expect(page.getByRole("button", { name: "Ditandai untuk dilihat lagi" })).toBeVisible();
    }
    await choose(page, answers[index]!);
    if (index === 0) {
      await page.reload();
      await expect(page.locator('[role="group"][aria-label="Pilihan jawaban simulasi"] button').first()).toHaveAttribute("aria-pressed", "true");
      await expect(page.getByRole("button", { name: "Ditandai untuk dilihat lagi" })).toBeVisible();
    }
    if (index === 3 || index === 7) {
      await page.getByRole("button", { name: "Selesaikan blok" }).click();
    } else if (index < 11) {
      await page.getByRole("button", { name: "Berikutnya" }).click();
    }
  }
  await page.getByRole("button", { name: "Kumpulkan simulasi", exact: true }).click();
  await expect(page.getByRole("alertdialog")).toContainText("1 soal kosong");
  await page.getByRole("button", { name: "Batal" }).click();
  await page.getByRole("button", { name: "Kumpulkan simulasi", exact: true }).click();
  await page.getByRole("button", { name: "Ya, kumpulkan" }).click();
  await expect(page.getByRole("heading", { name: "11 dari 12 benar" })).toBeVisible();
  await expect(page.getByText("Ini hasil soal latihan, bukan nilai resmi atau prediksi kelulusan.")).toBeVisible();
  await expect(page.locator("article")).toHaveCount(12);
  await expect(page.locator("body")).toContainText("TRANSKRIP_UNIK_MOCK_N5_009");
  await page.getByRole("button", { name: "Kembali ke Ujian" }).click();
  await expect(page.getByText("11 dari 12 benar (92%)")).toBeVisible();
  await expect(page.getByText("Riwayat tamu ini hanya tersimpan di perangkatmu.")).toBeVisible();
});

test("alur penuh JFT menjaga navigasi linear, refresh, dan dua putaran audio", async ({ page }) => {
  test.setTimeout(120_000);
  await openMock(page, "jft");
  const answers = [0, 1, 2, 3, 0, 2, 1, 3, 0, 2, 3, 1];
  for (let index = 0; index < answers.length; index += 1) {
    if (index === 6) {
      await expect(page.getByRole("button", { name: "Soal 3", exact: true })).toBeDisabled();
      await page.getByRole("button", { name: /Putar audio/ }).click();
      await expect(page.getByRole("button", { name: /Putar audio/ })).toContainText("(1/2)");
      await page.getByRole("button", { name: /Putar audio/ }).click();
      await expect(page.getByRole("button", { name: "Batas putar tercapai" })).toBeDisabled();
    }
    await choose(page, answers[index]!);
    if (index === 6) {
      await page.reload();
      await expect(page.getByRole("button", { name: "Batas putar tercapai" })).toContainText("(2/2)");
    }
    if (index >= 6 && index <= 8) {
      await expect(page.getByRole("button", { name: "Sebelumnya" })).toBeDisabled();
    }
    if (index === 2 || index === 5 || index === 8) {
      await page.getByRole("button", { name: "Selesaikan bagian" }).click();
    } else if (index < 11) {
      await page.getByRole("button", { name: "Berikutnya" }).click();
    }
  }
  await page.getByRole("button", { name: "Kumpulkan simulasi", exact: true }).click();
  await expect(page.getByRole("alertdialog")).toContainText("0 soal kosong");
  await page.getByRole("button", { name: "Ya, kumpulkan" }).click();
  await expect(page.getByRole("heading", { name: "12 dari 12 benar" })).toBeVisible();
  await expect(page.locator("article")).toHaveCount(12);
  await expect(page.locator("body")).toContainText("TRANSKRIP_UNIK_MOCK_JFT_009");
});

test("timer total JFT tetap saat pindah bagian dan waktu habis langsung mengumpulkan", async ({ page }) => {
  await openMock(page, "jft");
  const timer = page.getByRole("timer", { name: "Sisa waktu total" });
  await expect(timer).toBeVisible();
  await expect(timer).toHaveText(/^(?:12:00|11:59)$/);

  await choose(page, 0);
  await page.getByRole("button", { name: "Berikutnya" }).click();
  await expect(page.getByRole("button", { name: "Sebelumnya" })).toBeEnabled();
  await page.getByRole("button", { name: "Sebelumnya" }).click();
  await choose(page, 1);

  const before = await (await page.request.get("/api/mock/session")).json() as {
    serverNow: number;
    deadlineAt: number;
    sections: Array<{ deadlineAt: number | null }>;
  };
  expect(before.deadlineAt).toBeGreaterThan(before.serverNow);
  expect(new Set(before.sections.map((section) => section.deadlineAt)).size).toBe(1);

  const movedResponse = await page.request.patch("/api/mock/session", { data: { type: "finishSection" } });
  const moved = await movedResponse.json() as { activeSectionIndex: number; deadlineAt: number };
  expect(moved.activeSectionIndex).toBe(1);
  expect(moved.deadlineAt).toBe(before.deadlineAt);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Percakapan dan ungkapan" })).toBeVisible();
  await expect(page.getByRole("timer", { name: "Sisa waktu total" })).toBeVisible();
  const current = await (await page.request.get("/api/mock/session")).json() as typeof before;
  expect(current.deadlineAt).toBe(before.deadlineAt);
  expect(new Set(current.sections.map((section) => section.deadlineAt)).size).toBe(1);
  await page.request.post("/api/dev/mock-clock", { data: { advanceMs: current.deadlineAt - current.serverNow + 100 } });
  await page.reload();
  await expect(page.getByRole("heading", { name: "0 dari 12 benar" })).toBeVisible();
  await expect(page.getByText("Waktu habis, jadi simulasi dikumpulkan otomatis.")).toBeVisible();
});

test("waktu habis memindahkan blok lalu mengumpulkan otomatis", async ({ page }) => {
  test.setTimeout(90_000);
  await openMock(page, "n5");
  await choose(page, 0);
  const before = await page.request.get("/api/mock/session");
  const view = await before.json() as { serverNow: number; sections: Array<{ deadlineAt: number | null }> };
  const deadline = view.sections[0]!.deadlineAt!;
  await page.request.post("/api/dev/mock-clock", { data: { advanceMs: deadline - view.serverNow + 100 } });
  await page.reload();
  await expect(page.getByRole("heading", { name: "Tata bahasa dan Membaca" })).toBeVisible();
  await expect(page.getByText("Blok 2 dari 3")).toBeVisible();
  await page.request.post("/api/dev/mock-clock", { data: { advanceMs: 700_000 } });
  await page.reload();
  await expect(page.getByRole("heading", { name: "1 dari 12 benar" })).toBeVisible();
  await expect(page.getByText("Waktu habis, jadi simulasi dikumpulkan otomatis.")).toBeVisible();
});

test("API, HTML, dan cache browser tidak memuat rahasia sebelum dikumpulkan", async ({ page }) => {
  await openMock(page, "n5");
  const response = await page.request.get("/api/mock/session");
  const rawApi = await response.text();
  expect(response.headers()["cache-control"]).toContain("no-store");
  expect(() => assertSafePreSubmission(JSON.parse(rawApi), questions)).not.toThrow();
  const html = await page.request.get("/ujian/simulasi");
  expect(scanMockSecretMarkers(await html.text(), questions)).toEqual([]);
  expect(scanMockSecretMarkers(await page.locator("html").innerHTML(), questions)).toEqual([]);

  const browserCache = await page.evaluate(async () => {
    if (!("caches" in window)) return { supported: false, entries: [] as string[] };
    const entries: string[] = [];
    for (const key of await caches.keys()) {
      const cache = await caches.open(key);
      for (const request of await cache.keys()) {
        const cached = await cache.match(request);
        if (cached) entries.push(`${request.url}\n${await cached.text()}`);
      }
    }
    return { supported: true, entries };
  });
  expect(browserCache.supported).toBe(true);
  for (const entry of browserCache.entries) expect(scanMockSecretMarkers(entry, questions)).toEqual([]);
});

test("cookie sesi acak httpOnly dan tamu lain tidak bisa membaca sesi", async ({ page, browser }) => {
  const first = await page.request.post("/api/mock/session", { data: { exam: "n5" } });
  expect(first.ok()).toBe(true);
  const firstCookies = await page.context().cookies();
  const firstSession = firstCookies.find((cookie) => cookie.name === "nihongoin_mock_session")!;
  const firstOwner = firstCookies.find((cookie) => cookie.name === "nihongoin_mock_owner")!;
  expect(firstSession.httpOnly).toBe(true);
  expect(firstOwner.httpOnly).toBe(true);
  expect(firstSession.value).toMatch(/^[A-Za-z0-9_-]{43}$/);

  const second = await browser.newContext();
  await second.request.post("http://127.0.0.1:3100/api/mock/session", { data: { exam: "jft" } });
  const secondCookies = await second.cookies();
  const secondSession = secondCookies.find((cookie) => cookie.name === "nihongoin_mock_session")!;
  expect(secondSession.value).not.toBe(firstSession.value);
  await second.addCookies([{ name: firstSession.name, value: firstSession.value, url: "http://127.0.0.1:3100", httpOnly: true, sameSite: "Strict" }]);
  const stolen = await second.request.get("http://127.0.0.1:3100/api/mock/session");
  expect(stolen.status()).toBe(404);
  expect(await stolen.json()).toMatchObject({ code: "SESSION_NOT_FOUND" });
  await second.close();
});

test("API hanya membuka blok aktif dan menolak aksi listening JFT di luar soal aktif", async ({ page }) => {
  await openMock(page, "jft");
  const initial = await (await page.request.get("/api/mock/session")).json() as {
    questions: Array<{ id: string }>;
    totalQuestionCount: number;
  };
  expect(initial.questions).toHaveLength(3);
  expect(initial.totalQuestionCount).toBe(12);
  expect(initial.questions.some((question) => question.id === "mock-jft-draft-004")).toBe(false);

  await page.request.patch("/api/mock/session", { data: { type: "finishSection" } });
  const listeningResponse = await page.request.patch("/api/mock/session", { data: { type: "finishSection" } });
  expect(listeningResponse.ok()).toBe(true);
  const listening = await listeningResponse.json() as {
    activeSectionIndex: number;
    questions: Array<{ id: string }>;
  };
  expect(listening.activeSectionIndex).toBe(2);
  expect(listening.questions.map((question) => question.id)).toEqual(["mock-jft-draft-007"]);

  const earlyFinish = await page.request.patch("/api/mock/session", { data: { type: "finishSection" } });
  expect(earlyFinish.status()).toBe(409);
  expect(await earlyFinish.json()).toMatchObject({ code: "SECTION_NOT_FINISHED" });
  for (const action of [
    { type: "answer", questionId: "mock-jft-draft-008", choiceIndex: 0 },
    { type: "mark", questionId: "mock-jft-draft-008", marked: true },
    { type: "playAudio", questionId: "mock-jft-draft-008" },
  ]) {
    const response = await page.request.patch("/api/mock/session", { data: action });
    expect(response.status()).toBe(409);
    expect(await response.json()).toMatchObject({ code: "QUESTION_NOT_ACTIVE" });
  }

  const next = await page.request.patch("/api/mock/session", { data: { type: "navigate", questionIndex: 7 } });
  expect(next.ok()).toBe(true);
  const nextView = await next.json() as { questions: Array<{ id: string }> };
  expect(nextView.questions.map((question) => question.id)).toEqual(["mock-jft-draft-007", "mock-jft-draft-008"]);
  expect(nextView.questions.some((question) => question.id === "mock-jft-draft-009")).toBe(false);
});

test("struktur simulasi level lain menampilkan Masih disiapkan", async ({ page }) => {
  await startBasicOnboarding(page);
  await finishFirstPractice(page);
  await page.getByRole("button", { name: "Kembali ke Belajar" }).click();
  await page.getByLabel("Pilih ujian").selectOption("n4");
  await page.goto("/ujian");
  await expect(page.getByText("Masih disiapkan", { exact: true }).first()).toBeVisible();
  await expect(page.getByRole("button", { name: "Mulai simulasi mini" })).toHaveCount(0);
});
