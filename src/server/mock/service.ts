import "server-only";

import { existsSync } from "node:fs";
import path from "node:path";

import {
  JFT_REFERENCE_QUESTION_COUNT,
  JFT_TOTAL_MINUTES,
  MOCK_QUESTION_COUNT,
  scoringSections,
  timedSections,
  type ExamId,
  type TimedSection,
} from "@/config/exams";
import { SPOKEN_CHOICE_TYPES } from "@/config/tryout";
import type { Question, Stimulus } from "@/content/schema";
import type { VoiceFile } from "@/content/voice-schema";
import { estimateScore } from "@/lib/mock/estimate";
import {
  publicChoice,
  type MockAction,
  type MockResult,
  type MockResultReview,
  type MockMode,
  type MockScorePart,
  type MockSessionRecord,
  type MockSheetPart,
  type MockTypeScore,
  type PublicMockQuestion,
  type PublicMockSession,
} from "@/lib/mock/types";
import type { MockSessionStore } from "@/server/mock/store";

export interface MockContent {
  questions: Question[];
  stimuli: Stimulus[];
  /** Hanya dibaca untuk try out penuh. */
  voices?: VoiceFile;
}

function hasUsableAudio(question: Question): boolean {
  return question.audioSegments.every((segment) => {
    const audioSrc = segment.audioSrc;
    if (!audioSrc?.startsWith("/media/mock/")) return false;
    const root = path.resolve(process.cwd(), "private");
    const filename = path.resolve(root, audioSrc.slice(1));
    return filename.startsWith(`${root}${path.sep}`) && existsSync(filename);
  });
}

export class MockRuleError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly status = 409,
  ) {
    super(message);
  }
}

export function miniSectionDurationMs(
  exam: ExamId,
  sectionId: string,
  questionCount: number,
): number {
  const section = timedSections[exam].find((item) => item.id === sectionId);
  const reference = section?.approxQuestionCount;
  if (!section || section.minutes === undefined || !reference || questionCount < 1) {
    throw new MockRuleError("CONTENT_UNAVAILABLE", "Bagian simulasi belum tersedia", 503);
  }
  return Math.round((section.minutes * 60_000 * questionCount) / reference);
}

export function miniJftDurationMs(questionCount: number): number {
  if (!Number.isInteger(questionCount) || questionCount < 1) {
    throw new MockRuleError("CONTENT_UNAVAILABLE", "Simulasi JFT belum tersedia", 503);
  }
  return Math.round(
    (JFT_TOTAL_MINUTES * 60_000 * questionCount) / JFT_REFERENCE_QUESTION_COUNT,
  );
}

export function mockModeOf(session: Pick<MockSessionRecord, "mode">): MockMode {
  return session.mode ?? "mini";
}

function fullSectionDurationMs(exam: ExamId, sectionId: string): number {
  const minutes = timedSections[exam].find((item) => item.id === sectionId)?.minutes;
  if (!minutes) throw new MockRuleError("CONTENT_UNAVAILABLE", "Bagian try out belum tersedia", 503);
  return minutes * 60_000;
}

/** Di try out JLPT bagian mendengar jalan terus seperti rekaman di ruang ujian. */
export function mockSectionRules(session: Pick<MockSessionRecord, "mode" | "exam">, section: TimedSection) {
  const oneWay = mockModeOf(session) === "full" && session.exam !== "jft" && section.id === "listening";
  return {
    canGoBackward: oneWay ? false : section.canGoBackward ?? true,
    canSkip: oneWay ? false : section.canSkip ?? true,
    canMark: oneWay ? false : section.canMark ?? true,
    maxAudioPlays: oneWay ? 1 : section.maxAudioPlays ?? 2,
  };
}

function jftDeadline(session: MockSessionRecord): number {
  if (mockModeOf(session) === "full") return session.startedAt + JFT_TOTAL_MINUTES * 60_000;
  return session.startedAt + miniJftDurationMs(session.questionIds.length);
}

function sortedQuestions(content: MockContent, exam: ExamId): Question[] {
  const questions = [...content.questions].sort((a, b) => a.order - b.order);
  if (!hasCompleteMockContent(content, exam)) {
    throw new MockRuleError("CONTENT_UNAVAILABLE", "Simulasi belum tersedia", 503);
  }
  return questions;
}

export function hasCompleteMockContent(content: MockContent, exam: ExamId): boolean {
  const questions = content.questions;
  if (
    questions.length !== MOCK_QUESTION_COUNT ||
    questions.some((question) => question.exam !== exam) ||
    questions.some((question) => !hasUsableAudio(question)) ||
    content.stimuli.some((stimulus) => stimulus.exam !== exam) ||
    new Set(questions.map((question) => question.id)).size !== questions.length
  ) {
    return false;
  }
  for (const section of timedSections[exam]) {
    if (!questions.some((question) => question.timedSection === section.id)) {
      return false;
    }
    if (exam !== "jft" && !section.approxQuestionCount) {
      return false;
    }
  }
  return true;
}

function questionFor(session: MockSessionRecord, content: MockContent): Question[] {
  const byId = new Map(content.questions.map((question) => [question.id, question]));
  return session.questionIds.map((id) => {
    const question = byId.get(id);
    if (!question) throw new MockRuleError("CONTENT_UNAVAILABLE", "Soal dalam simulasi ini tidak ditemukan. Muat ulang halaman.", 503);
    return question;
  });
}

function activeClock(session: MockSessionRecord) {
  const clock = session.sections[session.activeSectionIndex];
  const deadlineAt = session.exam === "jft" ? jftDeadline(session) : clock?.deadlineAt;
  if (!clock || deadlineAt === null || deadlineAt === undefined) {
    throw new MockRuleError("SESSION_INVALID", "Waktu bagian ini tidak valid. Muat ulang halaman.", 500);
  }
  return { ...clock, deadlineAt };
}

function startSection(
  session: MockSessionRecord,
  content: MockContent,
  sectionIndex: number,
  startedAt: number,
) {
  const questions = questionFor(session, content);
  const clock = session.sections[sectionIndex];
  if (!clock) return;
  const questionIndexes = questions
    .map((question, index) => ({ question, index }))
    .filter((entry) => entry.question.timedSection === clock.id)
    .map((entry) => entry.index);
  clock.startedAt = startedAt;
  clock.deadlineAt = session.exam === "jft"
    ? jftDeadline(session)
    : startedAt + (mockModeOf(session) === "full"
      ? fullSectionDurationMs(session.exam, clock.id)
      : miniSectionDurationMs(session.exam, clock.id, questionIndexes.length));
  session.activeSectionIndex = sectionIndex;
  session.currentQuestionIndex = questionIndexes[0] ?? session.currentQuestionIndex;
}

function settle(
  session: MockSessionRecord,
  content: MockContent,
  now: number,
): boolean {
  let changed = false;
  if (session.exam === "jft") {
    // Sesi lama menyimpan deadline berbeda per bagian. Satu deadline turunan
    // dari waktu mulai membuat data lama dapat dibaca tanpa migrasi database.
    const deadlineAt = jftDeadline(session);
    for (const clock of session.sections) {
      if (clock.deadlineAt !== deadlineAt) {
        clock.deadlineAt = deadlineAt;
        changed = true;
      }
    }
  }
  while (session.status === "active") {
    const clock = activeClock(session);
    if (now < clock.deadlineAt) break;
    if (session.exam === "jft" || session.activeSectionIndex >= session.sections.length - 1) {
      session.status = "submitted";
      session.submittedAt = clock.deadlineAt;
      changed = true;
      break;
    }
    startSection(session, content, session.activeSectionIndex + 1, clock.deadlineAt);
    changed = true;
  }
  return changed;
}

function publicQuestion(question: Question, questionIndex: number): PublicMockQuestion {
  return {
    id: question.id,
    questionIndex,
    type: question.type,
    timedSection: question.timedSection,
    scoringSection: question.scoringSection,
    ...(question.stimulusId ? { stimulusId: question.stimulusId } : {}),
    order: question.order,
    prompt: question.prompt,
    choices: question.choices.map(publicChoice),
    ...(question.type === "sentence_ordering" ? { starPosition: question.starPosition } : {}),
    audio: question.audioSegments.length > 0
      ? {
          speakers: question.audioSegments.map((segment) => segment.speaker),
          ...(question.audioSegments.find((segment) => segment.audioSrc)?.audioSrc
            ? { audioSrc: `/api/mock/audio/${encodeURIComponent(question.id)}` }
            : {}),
        }
      : null,
  };
}

function scoreParts(
  reviews: MockResultReview[],
  configured: readonly { id: string; label: string }[],
  key: "scoringSection" | "timedSection",
): MockScorePart[] {
  return configured.map((section) => {
    const entries = reviews.filter((review) => review.question[key] === section.id);
    const correct = entries.filter((review) => review.correct).length;
    return {
      id: section.id,
      label: section.label,
      correct,
      total: entries.length,
      percentage: entries.length ? Math.round((correct / entries.length) * 100) : 0,
    };
  });
}

function buildResult(session: MockSessionRecord, content: MockContent): MockResult | null {
  if (session.status !== "submitted" || session.submittedAt === null) return null;
  const questions = questionFor(session, content);
  const parts = sheetParts(session, questions);
  const reviews = questions.map((question, questionIndex): MockResultReview => {
    const answer = session.answers[question.id];
    return {
      question: withTryoutDetails(publicQuestion(question, questionIndex), question, session, content, parts),
      selectedIndex: answer?.choiceIndex ?? null,
      correctIndex: question.answerIndex,
      correct: answer?.choiceIndex === question.answerIndex,
      translation: question.translation,
      explanation: question.explanation,
      whyWrong: question.whyWrong.map((entry) => ({
        choiceIndex: entry.choiceIndex,
        reason: entry.reason,
      })),
      transcript: question.audioSegments.map((segment) => ({
        speaker: segment.speaker,
        reading: segment.reading,
        script: segment.script,
      })),
    };
  });
  const correct = reviews.filter((review) => review.correct).length;
  const timed = scoreParts(reviews, timedSections[session.exam], "timedSection");
  return {
    correct,
    total: reviews.length,
    percentage: Math.round((correct / reviews.length) * 100),
    scoringSections: scoreParts(reviews, scoringSections[session.exam], "scoringSection"),
    timedSections: timed,
    focusAreas: timed.filter((part) => part.correct < part.total).map((part) => part.label),
    reviews,
    submittedAt: session.submittedAt,
    automatic: session.submittedAt === activeClock(session).deadlineAt,
    ...(mockModeOf(session) === "full" ? {
      estimate: estimateScore(session.exam, reviews.map((review) => ({
        scoringSection: review.question.scoringSection,
        correct: review.correct,
      }))),
      types: typeScores(session, questions),
      usedMs: session.submittedAt - session.startedAt,
    } : {}),
  };
}

/** Nomor 問題 tiap bagian, urut seperti lembar ujian. */
function sheetParts(session: MockSessionRecord, questions: Question[]): Map<string, MockSheetPart[]> {
  const parts = new Map<string, MockSheetPart[]>();
  if (mockModeOf(session) !== "full" || session.exam === "jft") return parts;
  questions.forEach((question, index) => {
    const list = parts.get(question.timedSection) ?? [];
    const last = list.at(-1);
    if (last?.type === question.type) last.count += 1;
    else list.push({ number: list.length + 1, type: question.type, firstQuestionIndex: index, count: 1 });
    parts.set(question.timedSection, list);
  });
  return parts;
}

function withTryoutDetails(
  item: PublicMockQuestion,
  question: Question,
  session: MockSessionRecord,
  content: MockContent,
  parts: Map<string, MockSheetPart[]>,
): PublicMockQuestion {
  if (mockModeOf(session) !== "full") return item;
  const part = parts.get(question.timedSection)?.find((entry) =>
    item.questionIndex >= entry.firstQuestionIndex && item.questionIndex < entry.firstQuestionIndex + entry.count);
  const audioSrc = question.audioSegments.find((segment) => segment.audioSrc)?.audioSrc;
  const voice = SPOKEN_CHOICE_TYPES.has(question.type) ? content.voices?.[question.id] : undefined;
  const spoken = voice?.options && voice.optionMarks ? { file: voice.options, marks: voice.optionMarks } : null;
  const hidden = spoken !== null && session.status === "active";
  return {
    ...item,
    // Di ujian asli pertanyaan mendengar tidak dicetak, jadi teksnya ditahan sampai dikumpulkan.
    ...(session.status === "active" && session.exam !== "jft" && question.audioSegments.length > 0 ? { prompt: "" } : {}),
    ...(hidden ? { choices: question.choices.map(() => ({})) } : {}),
    ...(spoken ? { spokenChoices: spoken } : {}),
    ...(part ? { part: { number: part.number, position: item.questionIndex - part.firstQuestionIndex + 1, count: part.count } } : {}),
    // Audio latihan memang berkas publik. Hanya audio simulasi mini yang lewat rute berizin.
    ...(item.audio && audioSrc && !audioSrc.startsWith("/media/mock/") ? { audio: { ...item.audio, audioSrc } } : {}),
  };
}

function typeScores(session: MockSessionRecord, questions: Question[]): MockTypeScore[] {
  const scores: MockTypeScore[] = [];
  let number = 0;
  for (const question of questions) {
    let last = scores.at(-1);
    if (!last || last.type !== question.type || last.timedSection !== question.timedSection) {
      number = last?.timedSection === question.timedSection ? number + 1 : 1;
      last = { type: question.type, timedSection: question.timedSection, number, correct: 0, total: 0 };
      scores.push(last);
    }
    last.total += 1;
    if (session.answers[question.id]?.choiceIndex === question.answerIndex) last.correct += 1;
  }
  return scores;
}

export function toPublicMockSession(
  session: MockSessionRecord,
  content: MockContent,
  serverNow: number,
): PublicMockSession {
  const questions = questionFor(session, content);
  const parts = sheetParts(session, questions);
  const full = mockModeOf(session) === "full";
  const activeSection = timedSections[session.exam][session.activeSectionIndex];
  const visibleEntries = questions
    .map((question, questionIndex) => ({ question, questionIndex }))
    .filter(({ question, questionIndex }) => {
      if (session.status === "submitted") return true;
      if (question.timedSection !== activeSection?.id) return false;
      const rules = activeSection ? mockSectionRules(session, activeSection) : null;
      const linearListening = rules?.canGoBackward === false && rules.canSkip === false;
      return !linearListening || questionIndex <= session.currentQuestionIndex;
    });
  const visibleIds = new Set(visibleEntries.map(({ question }) => question.id));
  const stimulusIds = new Set(
    visibleEntries.map(({ question }) => question.stimulusId).filter(Boolean),
  );
  const answers = Object.fromEntries(
    Object.entries(session.answers)
      .filter(([id]) => visibleIds.has(id))
      .map(([id, answer]) => [id, answer.choiceIndex]),
  );
  return {
    exam: session.exam,
    mode: mockModeOf(session),
    status: session.status,
    startedAt: session.startedAt,
    deadlineAt: activeClock(session).deadlineAt,
    submittedAt: session.submittedAt,
    serverNow,
    activeSectionIndex: session.activeSectionIndex,
    currentQuestionIndex: session.currentQuestionIndex,
    totalQuestionCount: questions.length,
    unansweredCount: questions.filter((question) => !session.answers[question.id]).length,
    questions: visibleEntries.map(({ question, questionIndex }) =>
      withTryoutDetails(publicQuestion(question, questionIndex), question, session, content, parts),
    ),
    stimuli: content.stimuli
      .filter((stimulus) => stimulusIds.has(stimulus.id))
      .map((stimulus) => ({ id: stimulus.id, ...(stimulus.title && (!full || /[\u3040-\u30ff\u4e00-\u9fff]/.test(stimulus.title)) ? { title: stimulus.title } : {}), text: stimulus.text })),
    sections: timedSections[session.exam].map((section, sectionIndex) => {
      const clock = session.sections[sectionIndex];
      const indexes = questions
        .map((question, index) => ({ question, index }))
        .filter((entry) => entry.question.timedSection === section.id)
        .map((entry) => entry.index);
      return {
        id: section.id,
        label: section.label,
        startedAt: clock?.startedAt ?? null,
        deadlineAt: session.exam === "jft"
          ? activeClock(session).deadlineAt
          : clock?.deadlineAt ?? null,
        firstQuestionIndex: indexes[0] ?? 0,
        questionCount: indexes.length,
        status:
          session.status === "submitted" || sectionIndex < session.activeSectionIndex
            ? "completed"
            : sectionIndex === session.activeSectionIndex
              ? "active"
              : "upcoming",
        ...mockSectionRules(session, section),
        ...(parts.has(section.id) ? { parts: parts.get(section.id) } : {}),
      };
    }),
    answers,
    markedQuestionIds: session.markedQuestionIds.filter((id) => visibleIds.has(id)),
    audioPlays: Object.fromEntries(
      Object.entries(session.audioPlays).filter(([id]) => visibleIds.has(id)),
    ),
    result: buildResult(session, content),
  };
}

export async function createMockSession(
  store: MockSessionStore,
  content: MockContent,
  exam: ExamId,
  ownerId: string,
  sessionId: string,
  now: number,
  userId?: string,
  /** Soal try out penuh yang sudah dipilih. Tanpa ini sesinya simulasi mini. */
  tryoutQuestions?: Question[],
): Promise<MockSessionRecord> {
  const questions = tryoutQuestions ?? sortedQuestions(content, exam);
  const session: MockSessionRecord = {
    id: sessionId,
    ...(tryoutQuestions ? { mode: "full" as const } : {}),
    ownerId,
    userId: userId ?? null,
    exam,
    status: "active",
    startedAt: now,
    submittedAt: null,
    activeSectionIndex: 0,
    currentQuestionIndex: 0,
    questionIds: questions.map((question) => question.id),
    sections: timedSections[exam].map((section) => ({
      id: section.id,
      startedAt: null,
      deadlineAt: exam === "jft" ? now + miniJftDurationMs(questions.length) : null,
    })),
    answers: {},
    markedQuestionIds: [],
    audioPlays: {},
  };
  if (exam === "jft") for (const clock of session.sections) clock.deadlineAt = jftDeadline(session);
  startSection(session, content, 0, now);
  await store.put(session, userId);
  return session;
}

export function assertMockAccountAccess(
  session: MockSessionRecord,
  userId: string | undefined,
): void {
  if (session.userId && session.userId !== userId) {
    // Samakan dengan sesi yang tidak ada agar cookie lama tidak menjadi oracle.
    throw new MockRuleError("SESSION_NOT_FOUND", "Simulasi tidak ditemukan. Mulai simulasi baru.", 404);
  }
}

export async function loadOwnedSession(
  store: MockSessionStore,
  content: MockContent,
  ownerId: string,
  sessionId: string,
  now: number,
  userId?: string,
): Promise<MockSessionRecord> {
  return store.transaction(sessionId, ownerId, async (session, save) => {
    if (!session) {
      throw new MockRuleError("SESSION_NOT_FOUND", "Simulasi tidak ditemukan. Mulai simulasi baru.", 404);
    }
    assertMockAccountAccess(session, userId);
    if (settle(session, content, now)) await save(session);
    return session;
  });
}

export async function applyMockAction(
  store: MockSessionStore,
  content: MockContent,
  ownerId: string,
  sessionId: string,
  action: MockAction,
  now: number,
  userId?: string,
): Promise<MockSessionRecord> {
  try {
    return await store.transaction(sessionId, ownerId, async (before, save) => {
      if (!before) {
        throw new MockRuleError("SESSION_NOT_FOUND", "Simulasi tidak ditemukan. Mulai simulasi baru.", 404);
      }
      assertMockAccountAccess(before, userId);
      const wasExpired = before.status === "active" && now >= activeClock(before).deadlineAt;
      const expiredMessage = before.exam === "jft"
        ? "Waktu simulasi sudah habis. Jawaban terakhir tidak bisa disimpan."
        : "Waktu bagian ini sudah habis. Jawaban terakhir tidak bisa disimpan.";
      const session = structuredClone(before);
      if (settle(session, content, now)) await save(session);
      if (wasExpired) {
        throw new MockRuleError("LATE_ANSWER", expiredMessage);
      }
      if (session.status !== "active") {
        throw new MockRuleError("SESSION_FINISHED", "Simulasi sudah dikumpulkan");
      }

  const questions = questionFor(session, content);
  const section = timedSections[session.exam][session.activeSectionIndex];
  const clock = activeClock(session);
  if (!section) throw new MockRuleError("SESSION_INVALID", "Bagian simulasi tidak valid. Muat ulang halaman.", 500);
  const activeSectionId = section.id;
  const { canGoBackward, canSkip, canMark, maxAudioPlays } = mockSectionRules(session, section);
  const linearListening = !canGoBackward && !canSkip;

  function requireQuestion(questionId: string): { question: Question; index: number } {
    const index = questions.findIndex((item) => item.id === questionId);
    const question = questions[index];
    if (!question || question.timedSection !== activeSectionId) {
      throw new MockRuleError("SECTION_CLOSED", "Soal ini tidak ada di bagian yang sedang dikerjakan");
    }
    return { question, index };
  }

  function checkLinearAccess(index: number) {
    if (!canGoBackward && index < session.currentQuestionIndex) {
      throw new MockRuleError("BACKWARD_FORBIDDEN", "Kamu tidak bisa kembali ke soal sebelumnya di bagian ini");
    }
    if (!canSkip && index > session.currentQuestionIndex + 1) {
      throw new MockRuleError("SKIP_FORBIDDEN", "Soal di bagian ini harus dikerjakan berurutan");
    }
  }

  function requireActiveForLinear(index: number) {
    if (linearListening && index !== session.currentQuestionIndex) {
      throw new MockRuleError(
        "QUESTION_NOT_ACTIVE",
        "Di bagian ini, hanya soal yang sedang dibuka yang bisa diubah",
      );
    }
  }

  switch (action.type) {
    case "answer": {
      const { question, index } = requireQuestion(action.questionId);
      checkLinearAccess(index);
      requireActiveForLinear(index);
      if (!Number.isInteger(action.choiceIndex) || !question.choices[action.choiceIndex]) {
        throw new MockRuleError("CHOICE_INVALID", "Pilihan jawaban tidak valid", 400);
      }
      session.answers[question.id] = { choiceIndex: action.choiceIndex, answeredAt: now };
      break;
    }
    case "navigate": {
      const question = questions[action.questionIndex];
      if (!question) throw new MockRuleError("QUESTION_INVALID", "Nomor soal tidak valid", 400);
      requireQuestion(question.id);
      checkLinearAccess(action.questionIndex);
      session.currentQuestionIndex = action.questionIndex;
      break;
    }
    case "navigateSection": {
      if (action.sectionId !== section.id) {
        throw new MockRuleError("SECTION_MOVE_FORBIDDEN", "Selesaikan bagian ini sebelum pindah ke bagian berikutnya");
      }
      break;
    }
    case "finishSection": {
      // Kiriman ulang setelah koneksi putus: bagian itu sudah selesai, jangan lewati bagian berikutnya.
      if (action.sectionId && action.sectionId !== section.id) break;
      if (session.activeSectionIndex >= session.sections.length - 1) {
        throw new MockRuleError("SUBMIT_REQUIRED", "Kumpulkan simulasi pada bagian terakhir");
      }
      if (linearListening) {
        const lastQuestionIndex = questions.reduce(
          (last, question, index) =>
            question.timedSection === activeSectionId ? index : last,
          -1,
        );
        if (session.currentQuestionIndex !== lastQuestionIndex) {
          throw new MockRuleError(
            "SECTION_NOT_FINISHED",
            "Selesaikan soal mendengar terakhir sebelum pindah bagian",
          );
        }
      }
      startSection(session, content, session.activeSectionIndex + 1, now);
      break;
    }
    case "mark": {
      const { question, index } = requireQuestion(action.questionId);
      requireActiveForLinear(index);
      if (!canMark) {
        throw new MockRuleError("MARK_FORBIDDEN", "Soal di bagian ini tidak bisa ditandai");
      }
      const marked = new Set(session.markedQuestionIds);
      if (action.marked) marked.add(question.id);
      else marked.delete(question.id);
      session.markedQuestionIds = [...marked];
      break;
    }
    case "playAudio": {
      const { question, index } = requireQuestion(action.questionId);
      requireActiveForLinear(index);
      if (question.audioSegments.length === 0) {
        throw new MockRuleError("AUDIO_NOT_FOUND", "Soal ini tidak punya audio", 400);
      }
      const limit = maxAudioPlays;
      const plays = session.audioPlays[question.id] ?? 0;
      if (plays >= limit) {
        throw new MockRuleError("AUDIO_LIMIT", `Audio sudah diputar ${limit} kali`);
      }
      session.audioPlays[question.id] = plays + 1;
      break;
    }
    case "submit": {
      if (!action.confirm) {
        throw new MockRuleError("CONFIRM_REQUIRED", "Pengumpulan harus dikonfirmasi", 400);
      }
      if (session.activeSectionIndex !== session.sections.length - 1) {
        throw new MockRuleError("SECTION_MOVE_FORBIDDEN", "Selesaikan bagian ini sebelum mengumpulkan simulasi");
      }
      session.status = "submitted";
      session.submittedAt = now;
      break;
    }
  }

  if (now >= clock.deadlineAt) {
    throw new MockRuleError("LATE_ANSWER", expiredMessage);
  }
      await save(session);
      return session;
    });
  } catch (error) {
    // Transaksi yang menolak aksi akan rollback. Penyelesaian karena waktu
    // tetap disimpan pada transaksi baru, sama seperti pembacaan sesi biasa.
    if (error instanceof MockRuleError && error.code === "LATE_ANSWER") {
      await loadOwnedSession(store, content, ownerId, sessionId, now, userId);
    }
    throw error;
  }
}
