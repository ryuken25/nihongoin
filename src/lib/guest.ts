import { DEFAULT_WORLD, isWorld, type WorldId } from "@/config/worlds";
import type { ExamId } from "@/config/exams";
import type { ReviewRecord } from "@/lib/review";

export const GUEST_SCHEMA_VERSION = 2;

export type OnboardingStep =
  | "welcome"
  | "exam"
  | "target"
  | "start"
  | "level_check"
  | "first_practice"
  | "complete";

export type DailyTarget = 5 | 10 | 15 | 20;
export type Theme = "light" | "dark";

export interface SessionAnswer {
  choiceIndex: number;
  correct: boolean;
  responseOrder?: number[];
}

export interface PracticeAttempt {
  id: string;
  sessionId: string;
  questionId: string;
  choiceIndex: number;
  correct: boolean;
  answeredAt: string;
  localDate: string;
}

export interface SavedQuestionChange {
  questionId: string;
  deleted: boolean;
  updatedAt: string;
  changeId: string;
}

export interface SyncAcknowledged {
  attemptIds: string[];
  sessionIds: string[];
  // questionId -> changeId yang sudah diterima server.
  savedQuestionChanges: Record<string, string>;
  // Id level yang stempelnya sudah ada di akun.
  stampIds?: string[];
}

export interface ActiveSession {
  id: string;
  seed: string;
  exam: ExamId;
  questionIds: string[];
  currentIndex: number;
  answers: Record<string, SessionAnswer>;
  startedAt: string;
  firstPractice: boolean;
  mode?: "random" | "level";
  lessonId?: string;
  /** Sesi ulangan. Pilihan jawaban ditutup dulu supaya diingat sendiri. */
  recall?: boolean;
  retryQueuedIds?: string[];
  retryAnswers?: Record<string, SessionAnswer>;
  retryIntroPending?: boolean;
  usedReactionIds?: string[];
  storyReactions?: Record<string, string>;
}

export interface CompletedSession {
  id: string;
  exam: ExamId;
  total: number;
  correct: number;
  completedAt: string;
  firstPractice: boolean;
  retry?: {
    total: number;
    attempted: number;
    correct: number;
    questionIds: string[];
  };
}

export interface MockHistoryEntry {
  id: string;
  exam: ExamId;
  total: number;
  correct: number;
  completedAt: string;
  percentage: number;
  focusAreas: string[];
  sectionPercentages: Array<{ id: string; label: string; percentage: number }>;
  /** Ada kalau ini try out penuh. Hasil lama dan simulasi mini tidak punya. */
  estimate?: { total: number; max: number; passed: boolean };
}

export interface ActivityDay {
  answered: number;
  correct: number;
}

export interface QuestionReport {
  questionId: string;
  createdAt: string;
}

export interface LessonProgress {
  cardIndex: number;
  updatedAt: string;
  completedAt: string | null;
}

export interface EarnedStamp {
  id: string;
  lessonId: string;
  earnedAt: string;
}

export interface GuestState {
  schemaVersion: typeof GUEST_SCHEMA_VERSION;
  onboarding: {
    step: OnboardingStep;
    exam: ExamId;
    unknownLevel: boolean;
    /** Belum bisa baca huruf Jepang, jadi mulai dari hiragana. Ujiannya tetap N5. */
    kanaFirst: boolean;
    targetMinutes: DailyTarget | null;
    startMode: "basic" | "check" | null;
    levelCheckIndex: number;
    levelCheckAnswers: number[];
    suggestedExam: ExamId | null;
  };
  settings: {
    furigana: boolean;
    theme: Theme;
    /** Dunia yang dipilih: warna dan pemandangan seluruh app. */
    world: WorldId;
    story: boolean;
    sound: boolean;
    /** Soal dibacakan begitu muncul. */
    autoRead: boolean;
  };
  reviews: Record<string, ReviewRecord>;
  lastAnsweredAt: Record<string, string>;
  activity: Record<string, ActivityDay>;
  activeSession: ActiveSession | null;
  completedSessions: CompletedSession[];
  mockHistory: MockHistoryEntry[];
  savedQuestions: string[];
  reports: QuestionReport[];
  practiceAttempts: PracticeAttempt[];
  lessonProgress: Record<string, LessonProgress>;
  stamps: Record<string, EarnedStamp>;
  accountPromptSeen: boolean;
  accountOwnerId: string | null;
  savedQuestionChanges: Record<string, SavedQuestionChange>;
  syncAcknowledged: SyncAcknowledged;
}

export function createDefaultGuestState(): GuestState {
  return {
    schemaVersion: GUEST_SCHEMA_VERSION,
    onboarding: {
      step: "welcome",
      exam: "n5",
      unknownLevel: false,
      kanaFirst: false,
      targetMinutes: null,
      startMode: null,
      levelCheckIndex: 0,
      levelCheckAnswers: [],
      suggestedExam: null,
    },
    settings: { furigana: true, theme: "light", world: DEFAULT_WORLD, story: true, sound: true, autoRead: false },
    reviews: {},
    lastAnsweredAt: {},
    activity: {},
    activeSession: null,
    completedSessions: [],
    mockHistory: [],
    savedQuestions: [],
    reports: [],
    practiceAttempts: [],
    lessonProgress: {},
    stamps: {},
    accountPromptSeen: false,
    accountOwnerId: null,
    savedQuestionChanges: {},
    syncAcknowledged: { attemptIds: [], sessionIds: [], savedQuestionChanges: {} },
  };
}

export function isOnboardingComplete(state: GuestState): boolean {
  return state.onboarding.step === "complete" || state.onboarding.targetMinutes !== null;
}

export function normalizeGuestState(value: unknown): GuestState {
  if (typeof value !== "object" || value === null) {
    return createDefaultGuestState();
  }
  const candidate = value as Omit<Partial<GuestState>, "schemaVersion"> & {
    schemaVersion?: number;
  };
  if (candidate.schemaVersion !== 1 && candidate.schemaVersion !== GUEST_SCHEMA_VERSION) {
    return createDefaultGuestState();
  }
  const defaults = createDefaultGuestState();
  const savedQuestions = candidate.savedQuestions ?? [];
  const savedQuestionChanges = { ...(candidate.savedQuestionChanges ?? {}) };
  for (const questionId of savedQuestions) {
    savedQuestionChanges[questionId] ??= {
      questionId,
      deleted: false,
      updatedAt: "1970-01-01T00:00:00.000Z",
      changeId: `legacy:${questionId}`,
    };
  }
  const onboarding = { ...defaults.onboarding, ...candidate.onboarding };
  if (onboarding.step === "first_practice") {
    onboarding.step = "complete";
  }
  return {
    ...defaults,
    ...candidate,
    schemaVersion: GUEST_SCHEMA_VERSION,
    onboarding,
    settings: { ...defaults.settings, ...candidate.settings, world: isWorld(candidate.settings?.world) ? candidate.settings.world : DEFAULT_WORLD },
    reviews: candidate.reviews ?? {},
    lastAnsweredAt: candidate.lastAnsweredAt ?? {},
    activeSession: candidate.activeSession ? {
      ...candidate.activeSession,
      seed: candidate.activeSession.seed ?? candidate.activeSession.id,
    } : null,
    activity: candidate.activity ?? {},
    completedSessions: candidate.completedSessions ?? [],
    mockHistory: candidate.mockHistory ?? [],
    savedQuestions,
    reports: candidate.reports ?? [],
    practiceAttempts: candidate.practiceAttempts ?? [],
    lessonProgress: candidate.lessonProgress ?? {},
    stamps: candidate.stamps ?? {},
    accountPromptSeen: candidate.accountPromptSeen ?? false,
    accountOwnerId: candidate.accountOwnerId ?? null,
    savedQuestionChanges,
    syncAcknowledged: {
      attemptIds: candidate.syncAcknowledged?.attemptIds ?? [],
      sessionIds: candidate.syncAcknowledged?.sessionIds ?? [],
      savedQuestionChanges: candidate.syncAcknowledged?.savedQuestionChanges ?? {},
      stampIds: candidate.syncAcknowledged?.stampIds ?? [],
    },
  };
}
