import { readFileSync } from "node:fs";
import path from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { questionSchema, stimulusSchema, type Question, type Stimulus } from "@/content/schema";
import type { MockAction, MockSessionRecord } from "@/lib/mock/types";
import { MemoryMockSessionStore } from "@/server/mock/store";
import {
  MockRuleError,
  applyMockAction,
  createMockSession,
  loadOwnedSession,
  miniSectionDurationMs,
  toPublicMockSession,
} from "@/server/mock/service";

const START = new Date("2030-01-02T03:04:05.000Z").getTime();
const OWNER = "pemilik-a";

function content(exam: "n5" | "jft") {
  const directory = path.join(process.cwd(), "content", "mock", exam);
  const readArray = (name: string): unknown[] => JSON.parse(readFileSync(path.join(directory, name), "utf8")) as unknown[];
  const stimuli = readArray("stimuli.json").map((item) => stimulusSchema.parse(item)) as Stimulus[];
  const questions = readArray("questions.json").map((item) => questionSchema.parse(item)) as Question[];
  return { questions, stimuli };
}

async function makeSession(exam: "n5" | "jft" = "n5") {
  const store = new MemoryMockSessionStore();
  const session = await createMockSession(store, content(exam), exam, OWNER, `sesi-${exam}`, START);
  return { store, session, data: content(exam) };
}

async function action(
  store: MemoryMockSessionStore,
  session: MockSessionRecord,
  data: ReturnType<typeof content>,
  value: MockAction,
  now = START + 1000,
) {
  return applyMockAction(store, data, OWNER, session.id, value, now);
}

async function moveToSection(store: MemoryMockSessionStore, session: MockSessionRecord, data: ReturnType<typeof content>, target: number, now = START + 1000) {
  let current = session;
  for (let index = session.activeSectionIndex; index < target; index += 1) {
    current = await action(store, current, data, { type: "finishSection" }, now + index * 100);
  }
  return current;
}

function expectCode(error: unknown, code: string) {
  expect(error).toBeInstanceOf(MockRuleError);
  expect((error as MockRuleError).code).toBe(code);
}

describe("sesi simulasi server dengan jam palsu", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(START);
  });

  it("menghitung durasi mini dari kepadatan tiap blok", () => {
    expect(miniSectionDurationMs("n5", "vocabulary", 4)).toBe(200_000);
    expect(miniSectionDurationMs("n5", "grammar_reading", 4)).toBe(400_000);
    expect(miniSectionDurationMs("n5", "listening", 4)).toBe(300_000);
    expect(miniSectionDurationMs("jft", "listening", 3)).toBe(180_000);
  });

  it("menyimpan waktu, bagian aktif, jawaban, dan jumlah putar audio", async () => {
    const { store, session, data } = await makeSession();
    expect(session.startedAt).toBe(START);
    expect(session.sections[0]).toMatchObject({ id: "vocabulary", startedAt: START, deadlineAt: START + 200_000 });
    await action(store, session, data, { type: "answer", questionId: data.questions[0]!.id, choiceIndex: 0 });
    const listening = await moveToSection(store, session, data, 2);
    const audio = data.questions.find((question) => question.audioSegments.length)!;
    const played = await action(store, listening, data, { type: "playAudio", questionId: audio.id }, START + 2000);
    const stored = await store.get(session.id);
    expect(stored?.activeSectionIndex).toBe(2);
    expect(stored?.answers[data.questions[0]!.id]).toMatchObject({ choiceIndex: 0, answeredAt: START + 1000 });
    expect(played.audioPlays[audio.id]).toBe(1);
  });

  it("tidak membuka sesi milik tamu lain", async () => {
    const { store, session, data } = await makeSession();
    await expectCode(
      await loadOwnedSession(store, data, "pemilik-b", session.id, START).catch((error: unknown) => error),
      "SESSION_NOT_FOUND",
    );
  });

  it("menolak jawaban telat dan tetap memindahkan blok", async () => {
    const { store, session, data } = await makeSession();
    const error = await action(store, session, data, { type: "answer", questionId: data.questions[0]!.id, choiceIndex: 0 }, START + 200_000).catch((cause: unknown) => cause);
    expectCode(error, "LATE_ANSWER");
    const stored = await store.get(session.id);
    expect(stored?.answers).toEqual({});
    expect(stored?.activeSectionIndex).toBe(1);
    expect(stored?.sections[1]?.startedAt).toBe(START + 200_000);
  });

  it("menolak pindah ke blok lain dan jawaban dari blok nonaktif", async () => {
    const { store, session, data } = await makeSession();
    expectCode(await action(store, session, data, { type: "navigateSection", sectionId: "listening" }).catch((error: unknown) => error), "SECTION_MOVE_FORBIDDEN");
    const listening = data.questions.find((question) => question.timedSection === "listening")!;
    expectCode(await action(store, session, data, { type: "answer", questionId: listening.id, choiceIndex: 0 }).catch((error: unknown) => error), "SECTION_CLOSED");
  });

  it("mengizinkan navigasi bebas hanya di dalam blok JLPT aktif", async () => {
    const { store, session, data } = await makeSession();
    const moved = await action(store, session, data, { type: "navigate", questionIndex: 3 });
    expect(moved.currentQuestionIndex).toBe(3);
    const back = await action(store, moved, data, { type: "navigate", questionIndex: 0 });
    expect(back.currentQuestionIndex).toBe(0);
    expectCode(await action(store, back, data, { type: "navigate", questionIndex: 4 }).catch((error: unknown) => error), "SECTION_CLOSED");
  });

  it("menolak kembali ke bagian JFT sebelumnya", async () => {
    const { store, session, data } = await makeSession("jft");
    const second = await moveToSection(store, session, data, 1);
    expect(second.activeSectionIndex).toBe(1);
    expectCode(await action(store, second, data, { type: "navigateSection", sectionId: "letters_vocabulary" }).catch((error: unknown) => error), "SECTION_MOVE_FORBIDDEN");
    expectCode(await action(store, second, data, { type: "navigate", questionIndex: 0 }).catch((error: unknown) => error), "SECTION_CLOSED");
  });

  it("menolak mundur dan lompat pada listening JFT", async () => {
    const { store, session, data } = await makeSession("jft");
    const listening = await moveToSection(store, session, data, 2);
    expectCode(await action(store, listening, data, { type: "navigate", questionIndex: 8 }).catch((error: unknown) => error), "SKIP_FORBIDDEN");
    const next = await action(store, listening, data, { type: "navigate", questionIndex: 7 });
    expectCode(await action(store, next, data, { type: "navigate", questionIndex: 6 }).catch((error: unknown) => error), "BACKWARD_FORBIDDEN");
    expectCode(await action(store, next, data, { type: "answer", questionId: data.questions[6]!.id, choiceIndex: 0 }).catch((error: unknown) => error), "BACKWARD_FORBIDDEN");
  });

  it("menolak putaran audio ketiga dan tetap mencatat dua putaran", async () => {
    const { store, session, data } = await makeSession("jft");
    const listening = await moveToSection(store, session, data, 2);
    const id = data.questions[6]!.id;
    await action(store, listening, data, { type: "playAudio", questionId: id });
    const twice = await action(store, listening, data, { type: "playAudio", questionId: id });
    expect(twice.audioPlays[id]).toBe(2);
    expectCode(await action(store, twice, data, { type: "playAudio", questionId: id }).catch((error: unknown) => error), "AUDIO_LIMIT");
    expect((await store.get(session.id))?.audioPlays[id]).toBe(2);
  });

  it("membatasi penanda pada blok yang mengizinkan", async () => {
    const { store, session, data } = await makeSession("jft");
    const marked = await action(store, session, data, { type: "mark", questionId: data.questions[0]!.id, marked: true });
    expect(marked.markedQuestionIds).toContain(data.questions[0]!.id);
    const listening = await moveToSection(store, marked, data, 2);
    expectCode(await action(store, listening, data, { type: "mark", questionId: data.questions[6]!.id, marked: true }).catch((error: unknown) => error), "MARK_FORBIDDEN");
  });

  it("memulai blok berikut dari deadline lama setelah koneksi lama terputus", async () => {
    const { store, session, data } = await makeSession();
    const loaded = await loadOwnedSession(store, data, OWNER, session.id, START + 650_000);
    expect(loaded.activeSectionIndex).toBe(2);
    expect(loaded.sections[1]?.deadlineAt).toBe(START + 600_000);
    expect(loaded.sections[2]?.startedAt).toBe(START + 600_000);
    expect(loaded.sections[2]?.deadlineAt).toBe(START + 900_000);
  });

  it("mengumpulkan otomatis pada deadline blok terakhir", async () => {
    const { store, session, data } = await makeSession();
    const loaded = await loadOwnedSession(store, data, OWNER, session.id, START + 900_000);
    expect(loaded.status).toBe("submitted");
    expect(loaded.submittedAt).toBe(START + 900_000);
    const view = toPublicMockSession(loaded, data, START + 900_000);
    expect(view.result).toMatchObject({ total: 12, correct: 0, percentage: 0, automatic: true });
  });

  it("mewajibkan konfirmasi dan menghitung hasil per bagian", async () => {
    const { store, session, data } = await makeSession();
    expectCode(await action(store, session, data, { type: "submit", confirm: false }).catch((error: unknown) => error), "CONFIRM_REQUIRED");
    let current = await action(store, session, data, { type: "answer", questionId: data.questions[0]!.id, choiceIndex: 0 });
    current = await moveToSection(store, current, data, 2);
    const submitted = await action(store, current, data, { type: "submit", confirm: true });
    const result = toPublicMockSession(submitted, data, START + 5000).result!;
    expect(result.correct).toBe(1);
    expect(result.scoringSections).toHaveLength(2);
    expect(result.timedSections).toHaveLength(3);
    expect(result.reviews).toHaveLength(12);
    expect(result.focusAreas.length).toBeGreaterThan(0);
  });
});
