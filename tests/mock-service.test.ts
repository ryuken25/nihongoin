import { beforeEach, describe, expect, it, vi } from "vitest";

import { EXAM_IDS, timedSections, type ExamId } from "@/config/exams";
import type { MockAction, MockSessionRecord } from "@/lib/mock/types";
import { MemoryMockSessionStore } from "@/server/mock/store";
import {
  MockRuleError,
  applyMockAction,
  createMockSession,
  hasCompleteMockContent,
  loadOwnedSession,
  miniJftDurationMs,
  miniSectionDurationMs,
  toPublicMockSession,
} from "@/server/mock/service";
import { mockContent as content } from "./fixtures/mock-content";

const START = new Date("2030-01-02T03:04:05.000Z").getTime();
const OWNER = "pemilik-a";

async function makeSession(exam: ExamId = "n5") {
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

  it.each([
    ["n5", [["vocabulary", 4, 200_000], ["grammar_reading", 4, 400_000], ["listening", 4, 300_000]]],
    ["n4", [["vocabulary", 4, 250_000], ["grammar_reading", 4, 550_000], ["listening", 4, 350_000]]],
    ["n3", [["vocabulary", 3, 225_000], ["grammar_reading", 5, 875_000], ["listening", 4, 400_000]]],
    ["n2", [["language_reading", 8, 1_050_000], ["listening", 4, 500_000]]],
    ["n1", [["language_reading", 8, 1_100_000], ["listening", 4, 550_000]]],
  ] as const)("menghitung durasi setiap blok mini %s dari config", (exam, sections) => {
    for (const [section, count, expected] of sections) {
      expect(miniSectionDurationMs(exam, section, count)).toBe(expected);
    }
  });

  it("menyediakan durasi untuk keenam ujian", () => {
    expect(EXAM_IDS).toHaveLength(6);
    expect(miniJftDurationMs(12)).toBe(720_000);
  });

  it.each(EXAM_IDS)("membuka, menjawab, mengumpulkan, dan membaca hasil %s", async (exam) => {
    const { store, session, data } = await makeSession(exam);
    let current = await action(store, session, data, {
      type: "answer",
      questionId: data.questions[0]!.id,
      choiceIndex: data.questions[0]!.answerIndex,
    });
    while (current.activeSectionIndex < current.sections.length - 1) {
      const section = timedSections[exam][current.activeSectionIndex]!;
      if (section.canGoBackward === false && section.canSkip === false) {
        const indexes = data.questions
          .map((question, index) => ({ question, index }))
          .filter(({ question }) => question.timedSection === section.id)
          .map(({ index }) => index);
        for (const index of indexes.slice(1)) {
          current = await action(store, current, data, { type: "navigate", questionIndex: index });
        }
      }
      current = await action(store, current, data, { type: "finishSection" });
    }
    current = await action(store, current, data, { type: "submit", confirm: true });
    const view = toPublicMockSession(current, data, START + 5000);
    expect(view.result).toMatchObject({ total: 12, correct: 1 });
    expect(view.result?.reviews).toHaveLength(12);
    expect(view.sections).toHaveLength(timedSections[exam].length);
  });

  it.each(EXAM_IDS)("fixture %s lengkap dengan audio", (exam) => {
    expect(hasCompleteMockContent(content(exam), exam)).toBe(true);
  });

  it("menutup simulasi ketika ada segmen audio yang belum punya berkas", () => {
    const broken = content("n4");
    const listening = broken.questions.find((question) => question.audioSegments.length > 0)!;
    delete listening.audioSegments[0]!.audioSrc;
    expect(hasCompleteMockContent(broken, "n4")).toBe(false);
  });

  it("menutup simulasi ketika nama berkas audio tidak ditemukan", () => {
    const broken = content("n3");
    const listening = broken.questions.find((question) => question.audioSegments.length > 0)!;
    listening.audioSegments[0]!.audioSrc = "/media/mock/berkas-tidak-ada.wav";
    expect(hasCompleteMockContent(broken, "n3")).toBe(false);
  });

  it("menolak pembuatan sesi dengan galat konten 503 ketika tidak ada soal", async () => {
    const error = await createMockSession(
      new MemoryMockSessionStore(),
      { questions: [], stimuli: [] },
      "n5",
      OWNER,
      "sesi-kosong",
      START,
    ).catch((cause: unknown) => cause);
    expectCode(error, "CONTENT_UNAVAILABLE");
    expect((error as MockRuleError).status).toBe(503);
  });

  it("menghitung satu durasi mini JFT dari 60 menit dan 60 soal acuan", () => {
    expect(miniJftDurationMs(12)).toBe(720_000);
    expect(miniJftDurationMs(6)).toBe(360_000);
  });

  it("memakai deadline JFT yang sama dan tidak mengubahnya saat pindah bagian", async () => {
    const { store, session, data } = await makeSession("jft");
    const deadline = START + 720_000;
    expect(session.sections.map((section) => section.deadlineAt)).toEqual([
      deadline, deadline, deadline, deadline,
    ]);
    expect(toPublicMockSession(session, data, START).deadlineAt).toBe(deadline);

    const answered = await action(store, session, data, {
      type: "answer", questionId: data.questions[0]!.id, choiceIndex: 0,
    });
    const nextQuestion = await action(store, answered, data, { type: "navigate", questionIndex: 1 });
    const back = await action(store, nextQuestion, data, { type: "navigate", questionIndex: 0 });
    const changed = await action(store, back, data, {
      type: "answer", questionId: data.questions[0]!.id, choiceIndex: 1,
    });
    expect(changed.answers[data.questions[0]!.id]?.choiceIndex).toBe(1);

    const second = await action(store, changed, data, { type: "finishSection" }, START + 200_000);
    expect(second.activeSectionIndex).toBe(1);
    expect(second.sections[1]?.deadlineAt).toBe(deadline);
    expect(second.sections.map((section) => section.deadlineAt)).toEqual([
      deadline, deadline, deadline, deadline,
    ]);
    expect(toPublicMockSession(second, data, START + 200_000).deadlineAt).toBe(deadline);
  });

  it("mengumpulkan JFT langsung saat deadline total habis, bukan pindah bagian", async () => {
    const { store, session, data } = await makeSession("jft");
    const error = await action(store, session, data, {
      type: "answer", questionId: data.questions[0]!.id, choiceIndex: 0,
    }, START + 720_000).catch((cause: unknown) => cause);
    expectCode(error, "LATE_ANSWER");
    const stored = await store.get(session.id);
    expect(stored?.status).toBe("submitted");
    expect(stored?.activeSectionIndex).toBe(0);
    expect(stored?.submittedAt).toBe(START + 720_000);
    expect(stored?.answers).toEqual({});
    expect(toPublicMockSession(stored!, data, START + 720_000).result?.automatic).toBe(true);
  });

  it("menormalkan deadline per bagian pada sesi JFT lama tanpa error", async () => {
    const { store, session, data } = await makeSession("jft");
    const legacy = structuredClone(session);
    legacy.sections = legacy.sections.map((section, index) => ({
      ...section,
      deadlineAt: START + (index + 1) * 180_000,
    }));
    await store.put(legacy);

    const loaded = await loadOwnedSession(store, data, OWNER, session.id, START + 200_000);
    expect(loaded.status).toBe("active");
    expect(loaded.activeSectionIndex).toBe(0);
    expect(loaded.sections.map((section) => section.deadlineAt)).toEqual([
      START + 720_000, START + 720_000, START + 720_000, START + 720_000,
    ]);
    expect(toPublicMockSession(loaded, data, START + 200_000).deadlineAt).toBe(START + 720_000);

    const expired = await loadOwnedSession(store, data, OWNER, session.id, START + 720_000);
    expect(expired.status).toBe("submitted");
    expect(expired.submittedAt).toBe(START + 720_000);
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

  it("menolak aksi blok lama yang telat tanpa melewati blok berikutnya", async () => {
    const { store, session, data } = await makeSession();
    const error = await action(store, session, data, { type: "finishSection" }, START + 200_000)
      .catch((cause: unknown) => cause);
    expectCode(error, "LATE_ANSWER");
    const stored = await store.get(session.id);
    expect(stored?.activeSectionIndex).toBe(1);
    expect(stored?.sections[1]?.startedAt).toBe(START + 200_000);
    expect(stored?.sections[1]?.deadlineAt).toBe(START + 600_000);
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

  it("tidak melewati bagian berikutnya kalau finishSection terkirim dua kali", async () => {
    const { store, session, data } = await makeSession();
    const finish = { type: "finishSection", sectionId: session.sections[0]!.id } as const;
    const first = await action(store, session, data, finish);
    expect(first.activeSectionIndex).toBe(1);
    const again = await action(store, first, data, finish, START + 2000);
    expect(again.activeSectionIndex).toBe(1);
  });

  it("menolak finishSection listening JFT sebelum soal terakhir dengan 409", async () => {
    const { store, session, data } = await makeSession("jft");
    const listening = await moveToSection(store, session, data, 2);
    const error = await action(store, listening, data, { type: "finishSection" }).catch((cause: unknown) => cause);
    expectCode(error, "SECTION_NOT_FINISHED");
    expect((error as MockRuleError).status).toBe(409);
    expect((await store.get(session.id))?.activeSectionIndex).toBe(2);
  });

  it("mengizinkan finishSection listening JFT dari soal terakhir", async () => {
    const { store, session, data } = await makeSession("jft");
    let current = await moveToSection(store, session, data, 2);
    current = await action(store, current, data, { type: "navigate", questionIndex: 7 });
    current = await action(store, current, data, { type: "navigate", questionIndex: 8 });
    current = await action(store, current, data, { type: "finishSection" });
    expect(current.activeSectionIndex).toBe(3);
  });

  it("hanya mengizinkan jawaban, tanda, dan audio pada soal listening JFT aktif", async () => {
    const { store, session, data } = await makeSession("jft");
    const listening = await moveToSection(store, session, data, 2);
    const nextId = data.questions[7]!.id;
    expectCode(await action(store, listening, data, { type: "answer", questionId: nextId, choiceIndex: 0 }).catch((error: unknown) => error), "QUESTION_NOT_ACTIVE");
    expectCode(await action(store, listening, data, { type: "mark", questionId: nextId, marked: true }).catch((error: unknown) => error), "QUESTION_NOT_ACTIVE");
    expectCode(await action(store, listening, data, { type: "playAudio", questionId: nextId }).catch((error: unknown) => error), "QUESTION_NOT_ACTIVE");
    expect((await store.get(session.id))?.answers[nextId]).toBeUndefined();
    expect((await store.get(session.id))?.audioPlays[nextId]).toBeUndefined();
  });

  it("tetap mengizinkan jawaban soal berikutnya pada N5", async () => {
    const { store, session, data } = await makeSession();
    const nextId = data.questions[1]!.id;
    const answered = await action(store, session, data, { type: "answer", questionId: nextId, choiceIndex: 0 });
    expect(answered.answers[nextId]?.choiceIndex).toBe(0);
  });

  it("hanya memproyeksikan soal dan stimulus blok aktif sebelum dikumpulkan", async () => {
    const { store, session, data } = await makeSession();
    const initial = toPublicMockSession(session, data, START);
    expect(initial.questions.map((question) => question.id)).toEqual(data.questions.slice(0, 4).map((question) => question.id));
    expect(initial.questions.some((question) => question.id === data.questions[4]!.id)).toBe(false);
    expect(initial.sections.map((section) => section.status)).toEqual(["active", "upcoming", "upcoming"]);
    const next = await action(store, session, data, { type: "finishSection" });
    const grammar = toPublicMockSession(next, data, START + 1000);
    expect(grammar.questions.map((question) => question.id)).toEqual(data.questions.slice(4, 8).map((question) => question.id));
    expect(grammar.stimuli.map((stimulus) => stimulus.id)).toEqual(data.stimuli.map((stimulus) => stimulus.id));
    expect(grammar.unansweredCount).toBe(12);
  });

  it("tidak mengirim isi soal listening JFT yang belum dibuka", async () => {
    const { store, session, data } = await makeSession("jft");
    let current = await moveToSection(store, session, data, 2);
    let view = toPublicMockSession(current, data, START);
    expect(view.questions.map((question) => question.id)).toEqual([data.questions[6]!.id]);
    expect(view.unansweredCount).toBe(12);
    current = await action(store, current, data, { type: "navigate", questionIndex: 7 });
    view = toPublicMockSession(current, data, START + 1000);
    expect(view.questions.map((question) => question.id)).toEqual([data.questions[6]!.id, data.questions[7]!.id]);
    expect(view.questions.some((question) => question.id === data.questions[8]!.id)).toBe(false);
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
