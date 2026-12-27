import { readFileSync } from "node:fs";
import path from "node:path";

import { expect, test, type Page } from "@playwright/test";

import { loadPracticeContent } from "@/content/practice-reader";
import type { Question } from "@/content/schema";
import { createDefaultGuestState, type ActiveSession } from "@/lib/guest";
import { stripFurigana } from "@/lib/furigana";
import {
  activateWithKeyboard,
  expectNoHorizontalOverflow,
  seedCompletedGuest,
  tabTo,
  waitForProgressSaved,
} from "./helpers";

const n3Questions = loadPracticeContent("n3").questions;
const n3ById = new Map(n3Questions.map((question) => [question.id, question]));
const n5Questions = loadPracticeContent("n5").questions;
const n5ById = new Map(n5Questions.map((question) => [question.id, question]));
const axeSource = readFileSync(
  path.join(process.cwd(), "node_modules", "axe-core", "axe.min.js"),
  "utf8",
);

function seededSession(questionIds: string[], overrides: Partial<ActiveSession> = {}): ActiveSession {
  return {
    id: `sesi-${overrides.seed ?? "uji"}`,
    seed: overrides.seed ?? "uji",
    exam: "n5",
    questionIds,
    currentIndex: 0,
    answers: {},
    startedAt: "2026-01-10T08:00:00.000Z",
    firstPractice: false,
    ...overrides,
  };
}

const interludeHeading = /^(Cocokkan kata|Dengar lalu susun|Pasangkan kata dengan artinya|Urutkan kartunya|Balas chat)$/;

async function expectNoAxeViolations(page: Page) {
  const hasAxe = await page.evaluate(() =>
    Boolean((window as unknown as { axe?: unknown }).axe),
  );
  if (!hasAxe) await page.addScriptTag({ content: axeSource });
  const violations = await page.evaluate(async () => {
    const axe = (window as unknown as {
      axe: {
        run: (
          context: Document,
          options: { runOnly: { type: string; values: string[] } },
        ) => Promise<{
          violations: Array<{
            id: string;
            help: string;
            nodes: Array<{ target: Array<string | string[]>; failureSummary?: string }>;
          }>;
        }>;
      };
    }).axe;
    const result = await axe.run(document, {
      runOnly: {
        type: "tag",
        values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"],
      },
    });
    return result.violations.map((violation) => ({
      id: violation.id,
      help: violation.help,
      nodes: violation.nodes.map((node) => ({
        target: node.target,
        failureSummary: node.failureSummary,
      })),
    }));
  });
  expect(violations, JSON.stringify(violations, null, 2)).toEqual([]);
}

async function answerN3WithKeyboard(page: Page, question: Question) {
  const tokenGroup = page.getByRole("group", { name: "Potongan kata" });
  if (await tokenGroup.count()) {
    if (question.type !== "sentence_ordering") throw new Error("Potongan kata pada jenis soal lain");
    for (const choiceIndex of question.correctOrder) {
      const token = tokenGroup.getByRole("button", {
        name: stripFurigana(question.choices[choiceIndex]!.text!),
        exact: true,
      });
      await activateWithKeyboard(page, token);
    }
  } else {
    const choices = page.getByRole("group", { name: "Pilihan jawaban" }).getByRole("button");
    await activateWithKeyboard(page, choices.nth(question.answerIndex));
  }
  await activateWithKeyboard(page, page.getByRole("button", { name: "Cek jawaban", exact: true }));
  const panel = page.getByRole("dialog", { name: "Pembahasan" });
  await expect(panel).toBeVisible();
  await expect(panel).toBeFocused();
  await expect(panel).toContainText("Benar.");
  await activateWithKeyboard(page, page.getByRole("button", { name: /Soal berikutnya|Lihat hasil/ }));
}

test("sesi acak N3 seluruhnya selesai dengan keyboard di lebar 360px", async ({ page }) => {
  test.setTimeout(180000);
  await page.setViewportSize({ width: 360, height: 740 });
  await seedCompletedGuest(page, {
    onboarding: {
      ...createDefaultGuestState().onboarding,
      exam: "n3",
      step: "complete",
      targetMinutes: 5,
      startMode: "basic",
    },
  });
  await page.goto("/belajar");
  await activateWithKeyboard(page, page.getByRole("button", { name: "Mulai latihan acak" }));
  await expect(page.locator("[data-session-mode]")).toHaveAttribute("data-session-mode", "random");
  await expectNoHorizontalOverflow(page);

  for (let guard = 0; guard < 25; guard += 1) {
    const result = page.locator("[data-session-result]");
    const questionRoot = page.locator("[data-question-id]");
    const interlude = page.getByRole("heading", { name: interludeHeading });
    await expect(questionRoot.or(interlude).or(result).first()).toBeVisible();
    if (await result.count()) break;
    if (await interlude.count()) {
      const skip = page.getByRole("button", { name: "Lewati", exact: true });
      if (await skip.count()) await activateWithKeyboard(page, skip);
      await expect(questionRoot.or(result).first()).toBeVisible();
      continue;
    }
    const id = await questionRoot.getAttribute("data-question-id");
    const question = n3ById.get(id!);
    expect(question, `Soal N3 ${id}`).toBeDefined();
    await answerN3WithKeyboard(page, question!);
  }

  const result = page.locator("[data-session-result]");
  await expect(result).toBeVisible();
  await expect(page.getByRole("heading", { name: "10 dari 10 benar" })).toBeVisible();
  await expect(page.locator('[data-date-stamp][data-exam="n3"]')).toBeVisible();
  await expect(page.getByRole("img", { name: /Stempel tanggal N3/ })).toHaveAttribute("aria-label", /済/);
  await expect(page.locator('img[src="/lulu/correct.webp"]')).toBeVisible();
  await expectNoHorizontalOverflow(page);

  await expect(page.getByRole("heading", { name: "Soal yang perlu diulang" })).toBeVisible();
  await expect(page.getByText("Tidak ada soal yang perlu diulang dari sesi ini.")).toBeVisible();
  await expect(page.locator("[data-result-explanation]")).toHaveCount(0);
  await expectNoHorizontalOverflow(page);
});

test("kartu susun kalimat bisa digeser dengan mouse lalu diatur dengan panah keyboard", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const question = n5ById.get("n5-konbini-007")!;
  expect(question.type).toBe("sentence_ordering");
  await seedCompletedGuest(page, {
    activeSession: seededSession(["n5-konbini-007"], { seed: "geser-mouse", mode: "random" }),
  });
  await page.goto("/latihan/sesi");
  await expect(page.locator("[data-question-id]")).toHaveAttribute("data-question-id", "n5-konbini-007");
  const dropZone = page.locator('[data-dropzone="sequence"]');
  await expect(dropZone).toBeVisible();
  await expect(dropZone).toContainText("Pilih potongan kata di bawah.");

  const pool = page.getByRole("group", { name: "Potongan kata" });
  const dropBox = await dropZone.boundingBox();
  expect(dropBox).not.toBeNull();

  async function dragPointer(sourceBox: { x: number; y: number; width: number; height: number }, x: number, y: number, release = true) {
    const startX = sourceBox.x + sourceBox.width / 2;
    const startY = sourceBox.y + sourceBox.height / 2;
    await page.mouse.move(startX, startY);
    await page.mouse.down();
    await page.mouse.move(startX + 12, startY + 4, { steps: 3 });
    await page.mouse.move(x, y, { steps: 10 });
    if (release) await page.mouse.up();
  }

  const firstToken = pool.getByRole("button", { name: "すみません、", exact: true });
  const firstBox = await firstToken.boundingBox();
  expect(firstBox).not.toBeNull();
  await dragPointer(firstBox!, dropBox!.x + dropBox!.width / 2, dropBox!.y + dropBox!.height / 2, false);
  await expect(dropZone.locator(".drag-placeholder")).toBeVisible();
  await page.mouse.up();
  await expect(dropZone.getByRole("button", { name: "すみません、", exact: true })).toBeVisible();

  await pool.getByRole("button", { name: "おにぎりを", exact: true }).click();
  await expect(dropZone.getByRole("button")).toHaveCount(2);

  const arrangedToMove = dropZone.getByRole("button", { name: "おにぎりを", exact: true });
  const arrangedBox = await arrangedToMove.boundingBox();
  const existingCard = dropZone.getByRole("button", { name: "すみません、", exact: true });
  const existingBox = await existingCard.boundingBox();
  expect(arrangedBox).not.toBeNull();
  expect(existingBox).not.toBeNull();
  await dragPointer(arrangedBox!, existingBox!.x + 2, existingBox!.y + existingBox!.height / 2, false);
  await expect(dropZone.locator(".drag-placeholder")).toBeVisible();
  await page.mouse.up();
  await expect.poll(async () => dropZone.getByRole("button").evaluateAll((buttons) =>
    buttons.map((button) => button.getAttribute("aria-label")),
  )).toEqual(["おにぎりを", "すみません、"]);

  const cancelToken = pool.getByRole("button", { name: "一つ", exact: true });
  const cancelBox = await cancelToken.boundingBox();
  expect(cancelBox).not.toBeNull();
  await dragPointer(cancelBox!, 5, 5, false);
  await expect(dropZone.locator(".drag-placeholder")).toHaveCount(0);
  await page.mouse.up();
  await expect(dropZone.getByRole("button", { name: "一つ", exact: true })).toHaveCount(0);
  await expect(cancelToken).toHaveAttribute("aria-pressed", "false");

  const keyboardCard = dropZone.getByRole("button", { name: "おにぎりを", exact: true });
  await tabTo(page, keyboardCard);
  await page.keyboard.press("ArrowRight");
  await expect.poll(async () => dropZone.getByRole("button").evaluateAll((buttons) =>
    buttons.map((button) => button.getAttribute("aria-label")),
  )).toEqual(["すみません、", "おにぎりを"]);
  await expect(keyboardCard).toBeFocused();
  await expect(page.locator('p.sr-only[aria-live="polite"]')).toContainText("おにぎりを pindah ke posisi 2 dari 2.");
  await page.keyboard.press("ArrowLeft");
  await expect.poll(async () => dropZone.getByRole("button").evaluateAll((buttons) =>
    buttons.map((button) => button.getAttribute("aria-label")),
  )).toEqual(["おにぎりを", "すみません、"]);
  await expect(keyboardCard).toBeFocused();
});

test("suara bisa dimatikan dari sesi dan tetap mati setelah muat ulang", async ({ page }) => {
  await seedCompletedGuest(page, {
    activeSession: seededSession(["n5-konbini-001"], { seed: "suara" }),
  });
  await page.goto("/latihan/sesi");
  const toggle = page.getByRole("button", { name: "Suara efek" });
  await expect(toggle).toHaveAttribute("aria-pressed", "true");
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-pressed", "false");
  await waitForProgressSaved(page);
  await page.reload();
  await expect(page.getByRole("button", { name: "Suara efek" })).toHaveAttribute("aria-pressed", "false");
});

test("aktivitas urutkan kartu bisa digeser dengan mouse dan panah keyboard", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/dev/komponen");
  const list = page.locator('[data-dropzone="ordering"]');
  const rows = list.locator("[data-order-id]");
  await expect(rows).toHaveCount(4);
  await list.scrollIntoViewIfNeeded();
  const before = await rows.evaluateAll((items) =>
    items.map((item) => item.getAttribute("data-order-id")!),
  );
  const firstBox = await rows.first().boundingBox();
  const lastBox = await rows.last().boundingBox();
  expect(firstBox).not.toBeNull();
  expect(lastBox).not.toBeNull();
  await page.mouse.move(lastBox!.x + 45, lastBox!.y + lastBox!.height / 2);
  await page.mouse.down();
  await page.mouse.move(lastBox!.x + 55, lastBox!.y + lastBox!.height / 2 + 8, { steps: 3 });
  await page.mouse.move(firstBox!.x + 45, firstBox!.y + 4, { steps: 10 });
  await expect(list.locator(".drag-placeholder")).toBeVisible();
  await page.mouse.up();
  await expect.poll(async () => rows.first().getAttribute("data-order-id")).toBe(before[3]);

  await rows.first().focus();
  await page.keyboard.press("ArrowRight");
  await expect.poll(async () => rows.evaluateAll((items) =>
    items.map((item) => item.getAttribute("data-order-id")),
  )).toEqual([before[0], before[3], before[1], before[2]]);
  await expect(rows.nth(1)).toBeFocused();
  await expect(page.locator('p.sr-only[aria-live="polite"]')).toContainText("pindah ke posisi 2 dari 4.");
});

test("reduced motion menampilkan hasil akhir tanpa gerak", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 390, height: 844 });
  const question = n5ById.get("n5-konbini-001")!;
  await seedCompletedGuest(page, {
    activeSession: seededSession(["n5-konbini-001"], { seed: "gerak-dikurangi" }),
  });
  await page.goto("/latihan/sesi");
  const wrongIndex = question.answerIndex === 0 ? 1 : 0;
  await page.getByRole("group", { name: "Pilihan jawaban" }).getByRole("button").nth(wrongIndex).click();
  await page.getByRole("button", { name: "Cek jawaban", exact: true }).click();
  const panel = page.getByRole("dialog", { name: "Pembahasan" });
  await expect(panel).toBeVisible();
  await expect(panel).toHaveCSS("animation-name", "none");
  await expect(page.locator('[data-pen-mark="slash"] path')).toHaveCSS("animation-name", "none");
  await expect(page.locator('[data-pen-mark="circle"] path')).toHaveCSS("animation-name", "none");
  await expect(page.locator('[data-pen-mark="circle"] path')).toHaveCSS("stroke-dashoffset", "0px");
  await expect(page.getByText("Salah", { exact: true })).toBeVisible();
  await expect(page.getByText("Benar", { exact: true })).toBeVisible();
  await expect(page.locator(".answer-bubble-fill").first()).toHaveCSS("animation-name", "none");

  await page.getByRole("button", { name: "Lihat hasil" }).click();
  const result = page.locator("[data-session-result]");
  await expect(result).toBeVisible();
  await expect(page.locator('img[src="/lulu/retry.webp"]')).toBeVisible();
  const stamp = page.locator("[data-date-stamp]");
  await expect(stamp).toBeVisible();
  await expect(stamp).toHaveCSS("animation-name", "none");
  await expect(stamp).toHaveCSS("opacity", "1");
  await expect(page.locator("[data-result-explanation]")).toHaveCount(1);
  await expect(page.locator("[data-result-explanation]")).toBeVisible();
});

test("soal salah mampir ke layar coba lagi dan yang benar diulang tercatat", async ({ page }) => {
  const question = n5ById.get("n5-konbini-001")!;
  await seedCompletedGuest(page, {
    activeSession: seededSession(["n5-konbini-001"], { seed: "coba-lagi", mode: "random" }),
  });
  await page.goto("/latihan/sesi");
  const choices = page.getByRole("group", { name: "Pilihan jawaban" }).getByRole("button");
  const wrongIndex = question.answerIndex === 0 ? 1 : 0;
  await choices.nth(wrongIndex).click();
  await page.getByRole("button", { name: "Cek jawaban", exact: true }).click();
  await expect(page.getByRole("dialog", { name: "Pembahasan" })).toBeVisible();
  await page.getByRole("button", { name: /Soal berikutnya|Lihat hasil/ }).click();

  await expect(page.getByRole("heading", { name: "1 soal mau dicoba lagi" })).toBeVisible();
  await page.getByRole("button", { name: "Lanjut", exact: true }).click();
  await expect(page.locator("[data-retry='true']")).toBeVisible();
  await expect(page.getByText("Coba lagi", { exact: true })).toBeVisible();
  await page.getByRole("group", { name: "Pilihan jawaban" }).getByRole("button").nth(question.answerIndex).click();
  await page.getByRole("button", { name: "Cek jawaban", exact: true }).click();
  await expect(page.getByRole("dialog", { name: "Pembahasan" })).toBeVisible();
  await page.getByRole("button", { name: "Lihat hasil" }).click();

  await expect(page.getByRole("heading", { name: "0 dari 1 benar" })).toBeVisible();
  await expect(page.locator("[data-retry-summary]")).toContainText("1 dari 1 soal coba lagi jadi benar.");
  await expect(page.locator("[data-date-stamp]")).toBeVisible();
  const explanationLink = page.getByRole("link", { name: "Lihat pembahasan" }).first();
  await expect(explanationLink).toBeVisible();
  await explanationLink.click();
  await expect(page.locator("[data-result-explanation]").first()).toBeInViewport();
  await expect(page.locator("[data-result-explanation]")).toContainText("Di coba lagi dan jadi benar.");
  await expect(page.getByRole("button", { name: "Ulangi soal salah", exact: true })).toBeVisible();
});

const examTargets = (["n2", "jft"] as const).map((exam) => {
  const questions = loadPracticeContent(exam).questions;
  const target = questions.find((question) =>
    question.choiceMode === "text"
    && question.choices.length >= 3
    && question.choices.every((choice) => Boolean(choice.text))
    && !question.stimulusId
    && question.type !== "sentence_ordering"
    && question.audioSegments.length === 0
  );
  if (!target) throw new Error(`Soal ${exam} untuk pemeriksaan axe tidak ditemukan`);
  return { exam, target };
});

for (const { exam, target } of examTargets) {
  for (const theme of ["light", "dark"] as const) {
    test(`sesi ${exam} tema ${theme} lolos axe sebelum dan sesudah menjawab`, async ({ page }) => {
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.setViewportSize({ width: 390, height: 844 });
      const initial = createDefaultGuestState();
      await seedCompletedGuest(page, {
        onboarding: {
          ...initial.onboarding,
          exam,
          step: "complete",
          targetMinutes: 5,
          startMode: "basic",
        },
        settings: { ...initial.settings, theme },
        activeSession: seededSession([target.id], { exam, seed: `axe-${exam}-${theme}` }),
      });
      await page.goto("/latihan/sesi");
      await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
      await expect(page.locator("[data-question-id]")).toHaveAttribute("data-question-id", target.id);
      await expectNoAxeViolations(page);

      const wrongIndex = target.answerIndex === 0 ? 1 : 0;
      await page.getByRole("group", { name: "Pilihan jawaban" }).getByRole("button").nth(wrongIndex).click();
      await page.getByRole("button", { name: "Cek jawaban", exact: true }).click();
      await expect(page.getByRole("dialog", { name: "Pembahasan" })).toBeVisible();
      await expectNoAxeViolations(page);

      await page.getByRole("button", { name: "Lihat hasil" }).click();
      await expect(page.locator("[data-session-result]")).toBeVisible();
      await expectNoAxeViolations(page);
    });
  }
}
