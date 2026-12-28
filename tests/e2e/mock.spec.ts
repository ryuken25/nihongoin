import { expect, test, type Page } from "@playwright/test";

import type { Question } from "@/content/schema";
import { assertSafePreSubmission, scanMockSecretMarkers } from "../../scripts/mock-secret-scan";
import { mockContent } from "../fixtures/mock-content";
import { e2eBaseURL, finishFirstPractice, startBasicOnboarding, pickStop } from "./helpers";

// APIRequestContext tidak menambahkan Origin otomatis seperti fetch di browser.
test.use({ extraHTTPHeaders: { Origin: e2eBaseURL } });

const questions = (["n5", "jft"] as const).flatMap((exam) => mockContent(exam).questions) as Question[];
const n5Questions = questions.filter((question) => question.exam === "n5").sort((a, b) => a.order - b.order);
const jftQuestions = questions.filter((question) => question.exam === "jft").sort((a, b) => a.order - b.order);

async function openMock(page: Page, exam: "n5" | "jft") {
  await startBasicOnboarding(page);
  await finishFirstPractice(page);
  await page.getByRole("button", { name: "Kembali ke Belajar" }).click();
  if (exam === "jft") {
    await pickStop(page, "Pilih ujian", "jft");
    await expect(page.getByRole("button", { name: /^Pilih ujian/ })).toHaveAttribute("data-value", "jft");
  }
  await page.request.post("/api/dev/mock-clock", { data: { reset: true } });
  await page.goto("/ujian");
  await page.getByRole("button", { name: "Mulai simulasi mini" }).click();
  await page.getByRole("button", { name: "Mulai simulasi", exact: true }).click();
  await expect(page.getByRole("group", { name: "Pilihan jawaban simulasi" })).toBeVisible();
  await expect(page.locator("footer")).toHaveCount(0);
}

async function choose(page: Page, answerIndex: number | null) {
  if (answerIndex === null) return;
  const choice = page.locator('[role="group"][aria-label="Pilihan jawaban simulasi"] button').nth(answerIndex);
  await choice.click();
  await expect(choice).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText("Jawaban tersimpan", { exact: true })).toBeVisible();
}

test("alur penuh N5 bertahan setelah refresh dan menyimpan riwayat perangkat", async ({ page }) => {
  test.setTimeout(120_000);
  await openMock(page, "n5");
  const answers = n5Questions.map((question, index) => index === 1 ? null : question.answerIndex);
  for (let index = 0; index < answers.length; index += 1) {
    if (index === 0) {
      await page.getByRole("button", { name: "Tandai untuk dilihat lagi" }).click();
      await expect(page.getByRole("button", { name: "Ditandai untuk dilihat lagi" })).toBeVisible();
    }
    await choose(page, answers[index]!);
    if (index === 0) {
      await page.reload();
      await expect(page.locator('[role="group"][aria-label="Pilihan jawaban simulasi"] button').nth(n5Questions[0]!.answerIndex)).toHaveAttribute("aria-pressed", "true");
      await expect(page.getByRole("button", { name: "Ditandai untuk dilihat lagi" })).toBeVisible();
    }
    const nextQuestion = n5Questions[index + 1];
    if (nextQuestion && nextQuestion.timedSection !== n5Questions[index]!.timedSection) {
      await page.getByRole("button", { name: "Selesaikan blok" }).click();
      if (answers.slice(0, index + 1).some((answer, at) => answer === null && n5Questions[at]!.timedSection === n5Questions[index]!.timedSection)) {
        await expect(page.getByRole("alertdialog")).toContainText("1 soal kosong");
        await page.getByRole("button", { name: "Ya, lanjut" }).click();
      }
    } else if (nextQuestion) {
      await page.getByRole("button", { name: "Berikutnya" }).click();
    }
  }
  await page.getByRole("button", { name: "Kumpulkan simulasi", exact: true }).click();
  await expect(page.getByRole("alertdialog")).toContainText("1 soal kosong");
  await page.getByRole("button", { name: "Batal" }).click();
  await page.getByRole("button", { name: "Kumpulkan simulasi", exact: true }).click();
  await page.getByRole("button", { name: "Ya, kumpulkan" }).click();
  const correct = answers.filter((answer, index) => answer === n5Questions[index]!.answerIndex).length;
  await expect(page.getByRole("heading", { name: `${correct} dari ${n5Questions.length} benar` })).toBeVisible();
  await expect(page.getByText("Ini hasil soal latihan, bukan nilai resmi atau prediksi kelulusan.")).toBeVisible();
  await expect(page.locator("[data-mock-review]")).toHaveCount(n5Questions.length);
  const transcript = n5Questions.flatMap((question) => question.audioSegments).find((segment) => segment.script.includes("TRANSKRIP_UNIK_"))?.script;
  expect(transcript).toBeTruthy();
  await expect(page.locator("body")).toContainText(transcript!);
  await page.getByRole("button", { name: "Kembali ke Ujian" }).click();
  const percentage = Math.round((correct / n5Questions.length) * 100);
  await expect(page.getByText(`${correct} dari ${n5Questions.length} benar (${percentage}%)`)).toBeVisible();
  await expect(page.getByText("Riwayat tamu ini hanya tersimpan di perangkatmu.")).toBeVisible();
});

test("alur penuh JFT menjaga navigasi linear, refresh, dan dua putaran audio", async ({ page }) => {
  test.setTimeout(120_000);
  await openMock(page, "jft");
  const answers = jftQuestions.map((question) => question.answerIndex);
  const firstListeningIndex = jftQuestions.findIndex((question) => question.timedSection === "listening");
  const listeningCount = jftQuestions.filter((question) => question.timedSection === "listening").length;
  for (let index = 0; index < answers.length; index += 1) {
    if (index === firstListeningIndex) {
      await expect(page.getByRole("button", { name: `Soal ${listeningCount}`, exact: true })).toBeDisabled();
      await page.getByRole("button", { name: /Putar audio/ }).click();
      await expect(page.getByText("Sisa 1 kali putar.")).toBeVisible();
      await page.getByRole("button", { name: "Putar lagi" }).click();
      await expect(page.getByRole("button", { name: "Batas putar tercapai" })).toBeDisabled();
    }
    await choose(page, answers[index]!);
    if (index === firstListeningIndex) {
      await page.reload();
      await expect(page.getByRole("button", { name: "Batas putar tercapai" })).toBeDisabled();
    }
    if (jftQuestions[index]!.timedSection === "listening") {
      await expect(page.getByRole("button", { name: "Sebelumnya" })).toHaveCount(0);
    }
    const nextQuestion = jftQuestions[index + 1];
    if (nextQuestion && nextQuestion.timedSection !== jftQuestions[index]!.timedSection) {
      await page.getByRole("button", { name: "Selesaikan bagian" }).click();
    } else if (nextQuestion) {
      await page.getByRole("button", { name: "Berikutnya" }).click();
    }
  }
  await page.getByRole("button", { name: "Kumpulkan simulasi", exact: true }).click();
  await expect(page.getByRole("alertdialog")).toContainText("Semua soal sudah dijawab.");
  await page.getByRole("button", { name: "Ya, kumpulkan" }).click();
  await expect(page.getByRole("heading", { name: `${jftQuestions.length} dari ${jftQuestions.length} benar` })).toBeVisible();
  await expect(page.locator("[data-mock-review]")).toHaveCount(jftQuestions.length);
  const transcript = jftQuestions.flatMap((question) => question.audioSegments).find((segment) => segment.script.includes("TRANSKRIP_UNIK_"))?.script;
  expect(transcript).toBeTruthy();
  await expect(page.locator("body")).toContainText(transcript!);
});

test("timer total JFT tetap saat pindah bagian dan waktu habis langsung mengumpulkan", async ({ page }) => {
  await openMock(page, "jft");
  const timer = page.getByRole("timer", { name: "Sisa waktu total" });
  await expect(timer).toBeVisible();
  await expect(timer).toHaveText(/^(?:12:00|11:59)$/);

  const firstQuestion = jftQuestions[0]!;
  const wrongIndex = (firstQuestion.answerIndex + 1) % firstQuestion.choices.length;
  await choose(page, wrongIndex);
  await page.getByRole("button", { name: "Berikutnya" }).click();
  await expect(page.getByRole("button", { name: "Sebelumnya" })).toBeEnabled();
  await page.getByRole("button", { name: "Sebelumnya" }).click();
  await choose(page, wrongIndex);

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
  await expect(page.getByRole("heading", { name: `0 dari ${jftQuestions.length} benar` })).toBeVisible();
  await expect(page.getByText("Waktu habis, jadi simulasi dikumpulkan otomatis.")).toBeVisible();
});

test("waktu habis memindahkan blok lalu mengumpulkan otomatis", async ({ page }) => {
  test.setTimeout(90_000);
  await openMock(page, "n5");
  await choose(page, n5Questions[0]!.answerIndex);
  const before = await page.request.get("/api/mock/session");
  const view = await before.json() as { serverNow: number; sections: Array<{ deadlineAt: number | null }> };
  const deadline = view.sections[0]!.deadlineAt!;
  await page.request.post("/api/dev/mock-clock", { data: { advanceMs: deadline - view.serverNow + 100 } });
  await page.reload();
  await expect(page.getByRole("heading", { name: "Tata bahasa dan Membaca" })).toBeVisible();
  await expect(page.getByText(/, blok 2 dari 3$/)).toBeVisible();
  await page.request.post("/api/dev/mock-clock", { data: { advanceMs: 700_000 } });
  await page.reload();
  await expect(page.getByRole("heading", { name: `1 dari ${n5Questions.length} benar` })).toBeVisible();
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
  const examInfoHtml = await page.request.get("/ujian");
  expect(scanMockSecretMarkers(await examInfoHtml.text(), questions)).toEqual([]);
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
  await second.request.post(`${e2eBaseURL}/api/mock/session`, { data: { exam: "jft" } });
  const secondCookies = await second.cookies();
  const secondSession = secondCookies.find((cookie) => cookie.name === "nihongoin_mock_session")!;
  expect(secondSession.value).not.toBe(firstSession.value);
  await second.addCookies([{ name: firstSession.name, value: firstSession.value, url: e2eBaseURL, httpOnly: true, sameSite: "Strict" }]);
  const stolen = await second.request.get(`${e2eBaseURL}/api/mock/session`);
  expect(stolen.status()).toBe(404);
  expect(await stolen.json()).toMatchObject({ code: "SESSION_NOT_FOUND" });
  await second.close();
});

test("API hanya membuka blok aktif dan menolak aksi listening JFT di luar soal aktif", async ({ page }) => {
  await openMock(page, "jft");
  const sectionIds = [...new Set(jftQuestions.map((question) => question.timedSection))];
  const listeningSectionIndex = sectionIds.indexOf("listening");
  const firstSection = jftQuestions[0]!.timedSection;
  const firstSectionQuestions = jftQuestions.filter((question) => question.timedSection === firstSection);
  const secondSectionFirst = jftQuestions.find((question) => question.timedSection !== firstSection)!;
  const listeningQuestions = jftQuestions.filter((question) => question.timedSection === "listening");
  const firstListeningIndex = jftQuestions.findIndex((question) => question.timedSection === "listening");
  expect(listeningQuestions.length).toBeGreaterThanOrEqual(3);
  const initial = await (await page.request.get("/api/mock/session")).json() as {
    questions: Array<{ id: string }>;
    totalQuestionCount: number;
  };
  expect(initial.questions).toHaveLength(firstSectionQuestions.length);
  expect(initial.totalQuestionCount).toBe(jftQuestions.length);
  expect(initial.questions.some((question) => question.id === secondSectionFirst.id)).toBe(false);

  let listeningResponse: Awaited<ReturnType<typeof page.request.patch>> | undefined;
  for (let index = 0; index < listeningSectionIndex; index += 1) {
    listeningResponse = await page.request.patch("/api/mock/session", { data: { type: "finishSection" } });
  }
  expect(listeningResponse).toBeDefined();
  expect(listeningResponse!.ok()).toBe(true);
  const listening = await listeningResponse!.json() as {
    activeSectionIndex: number;
    questions: Array<{ id: string }>;
  };
  expect(listening.activeSectionIndex).toBe(listeningSectionIndex);
  expect(listening.questions.map((question) => question.id)).toEqual([listeningQuestions[0]!.id]);

  const earlyFinish = await page.request.patch("/api/mock/session", { data: { type: "finishSection" } });
  expect(earlyFinish.status()).toBe(409);
  expect(await earlyFinish.json()).toMatchObject({ code: "SECTION_NOT_FINISHED" });
  for (const action of [
    { type: "answer", questionId: listeningQuestions[1]!.id, choiceIndex: 0 },
    { type: "mark", questionId: listeningQuestions[1]!.id, marked: true },
    { type: "playAudio", questionId: listeningQuestions[1]!.id },
  ]) {
    const response = await page.request.patch("/api/mock/session", { data: action });
    expect(response.status()).toBe(409);
    expect(await response.json()).toMatchObject({ code: "QUESTION_NOT_ACTIVE" });
  }

  const next = await page.request.patch("/api/mock/session", { data: { type: "navigate", questionIndex: firstListeningIndex + 1 } });
  expect(next.ok()).toBe(true);
  const nextView = await next.json() as { questions: Array<{ id: string }> };
  expect(nextView.questions.map((question) => question.id)).toEqual(listeningQuestions.slice(0, 2).map((question) => question.id));
  expect(nextView.questions.some((question) => question.id === listeningQuestions[2]!.id)).toBe(false);
});

test("simulasi N4 terbuka ketika fixturenya lengkap", async ({ page }) => {
  await startBasicOnboarding(page);
  await finishFirstPractice(page);
  await page.getByRole("button", { name: "Kembali ke Belajar" }).click();
  await pickStop(page, "Pilih ujian", "n4");
  await page.goto("/ujian");
  await expect(page.getByRole("button", { name: "Mulai simulasi mini" })).toBeVisible();
});

test("tombol beranda bertanya dulu saat simulasi jalan dan jawaban tetap ada", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openMock(page, "n5");
  const choices = page.getByRole("group", { name: "Pilihan jawaban simulasi" }).getByRole("button");
  await choices.nth(1).click();
  await expect(choices.nth(1)).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText("Jawaban tersimpan", { exact: true })).toBeVisible();

  const home = page.getByRole("link", { name: "Kembali ke beranda" });
  const dialog = page.getByRole("alertdialog", { name: "Keluar dari simulasi?" });
  await home.click();
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(page).toHaveURL(/\/ujian\/simulasi$/);

  // Di HP menu bawah disembunyikan selama simulasi, di layar lebar menu samping tetap ada.
  await expect(page.getByRole("link", { name: "Latihan", exact: true })).toHaveCount(0);
  await page.setViewportSize({ width: 1280, height: 844 });
  await page.getByRole("link", { name: "Latihan", exact: true }).click();
  await dialog.getByRole("button", { name: "Lanjut mengerjakan" }).click();
  await expect(page).toHaveURL(/\/ujian\/simulasi$/);

  await home.click();
  await dialog.getByRole("button", { name: "Ya, keluar" }).click();
  await expect(page.getByRole("heading", { name: "Mau belajar apa hari ini?" })).toBeVisible();
  await expect(home).toHaveCount(0);

  await page.getByRole("link", { name: "Ujian", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Simulasi dan format ujian" })).toBeVisible();
  await page.getByRole("button", { name: "Mulai simulasi mini" }).click();
  await expect(choices.nth(1)).toHaveAttribute("aria-pressed", "true");
});
