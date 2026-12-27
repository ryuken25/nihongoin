import { QUESTION_TYPE_META, type ExamId } from "@/config/exams";
import type { Question } from "@/content/schema";
import type { ActiveSession } from "@/lib/guest";
import { isReviewDue, scheduleReview, toLocalDateKey, type ReviewRecord } from "@/lib/review";
import { shuffleWithSeed } from "@/lib/seeded-random";

export const STORY_SESSION_QUESTION_COUNT = 10;
export const STORY_SESSION_MAX_REVIEWS = 3;
export const STORY_SESSION_MIN_TYPES = 4;
export const LEVEL_SESSION_MIN_TAUGHT = 6;

export interface SessionHistoryEntry {
  questionIds: readonly string[];
}

interface BaseSessionOptions {
  exam: ExamId;
  questions: readonly Question[];
  seed: string;
  todayKey: string;
  reviews?: Readonly<Record<string, ReviewRecord>>;
  lastAnsweredAt?: Readonly<Record<string, string>>;
  recentSessions?: readonly SessionHistoryEntry[];
  count?: number;
}

export type RandomSessionOptions = BaseSessionOptions;

export interface LevelSessionOptions extends BaseSessionOptions {
  lessonId: string;
}

export interface SessionPlan {
  mode: "random" | "level";
  lessonId?: string;
  seed: string;
  questions: Question[];
  questionIds: string[];
  reviewQuestionIds: string[];
  taughtQuestionIds: string[];
  recentFallbackQuestionIds: string[];
}

interface QuestionUnit {
  key: string;
  questions: Question[];
  rank: number;
  reviewCount: number;
  taughtCount: number;
  minimumDifficulty: number;
}

interface SearchState {
  unitIndices: number[];
  count: number;
  reviewCount: number;
  taughtCount: number;
  types: string[];
  rankScore: number;
}

export function isQuestionReadyForSession(question: Question): boolean {
  if (!QUESTION_TYPE_META[question.type].listening) return true;
  return question.audioSegments.length > 0 && question.audioSegments.every(
    (segment) => Boolean(segment.audioSrc?.trim()),
  );
}

function hasTypeRunOverTwo(questions: readonly Question[]): boolean {
  let previous = "";
  let run = 0;
  for (const question of questions) {
    run = question.type === previous ? run + 1 : 1;
    previous = question.type;
    if (run > 2) return true;
  }
  return false;
}

function recentQuestionIds(entries: readonly SessionHistoryEntry[]): Set<string> {
  return new Set(entries.slice(-3).flatMap((entry) => entry.questionIds));
}

function makeUnits(
  options: BaseSessionOptions,
  mode: "random" | "level",
  lessonId?: string,
): QuestionUnit[] {
  const reviews = options.reviews ?? {};
  const lastAnsweredAt = options.lastAnsweredAt ?? {};
  const recent = recentQuestionIds(options.recentSessions ?? []);
  const groups = new Map<string, Question[]>();
  for (const question of options.questions) {
    if (question.exam !== options.exam || !isQuestionReadyForSession(question)) continue;
    const key = question.stimulusId ? `stimulus:${question.stimulusId}` : `question:${question.id}`;
    const group = groups.get(key) ?? [];
    group.push(question);
    groups.set(key, group);
  }

  const units: QuestionUnit[] = [];
  for (const [key, grouped] of groups) {
    const questions = [...grouped].sort((left, right) => left.order - right.order);
    const reviewCount = questions.filter((question) => reviews[question.id]).length;
    const taughtCount = lessonId
      ? questions.filter((question) => question.lessonIds?.includes(lessonId)).length
      : 0;
    const hasDue = questions.some((question) => {
      const review = reviews[question.id];
      return review ? isReviewDue(review, options.todayKey) : false;
    });
    const hasRecent = questions.some((question) => recent.has(question.id));
    const allFresh = questions.every(
      (question) => !reviews[question.id] && !lastAnsweredAt[question.id],
    );
    let rank: number;
    if (hasDue) {
      rank = 0;
    } else if (mode === "level" && taughtCount > 0) {
      rank = hasRecent ? 2 : 1;
    } else if (allFresh) {
      rank = hasRecent ? 3 : 2;
    } else {
      rank = hasRecent ? 5 : 4;
    }
    units.push({
      key,
      questions,
      rank,
      reviewCount,
      taughtCount,
      minimumDifficulty: Math.min(...questions.map((question) => question.difficulty)),
    });
  }
  return units;
}

function orderUnits(units: QuestionUnit[], seed: string): QuestionUnit[] {
  const ordered: QuestionUnit[] = [];
  for (const rank of [...new Set(units.map((unit) => unit.rank))].sort()) {
    ordered.push(...shuffleWithSeed(
      units.filter((unit) => unit.rank === rank),
      `${seed}:peringkat-${rank}`,
    ));
  }
  return ordered;
}

const SEARCH_POOL_SIZE = 30;

// Jenis yang sudah cukup beragam digabung agar pencarian tetap cepat saat bank soal membesar.
function stateKey(state: SearchState, taughtGoal: number, typeGoal: number): string {
  return [
    state.count,
    state.reviewCount,
    Math.min(state.taughtCount, taughtGoal),
    state.types.length >= typeGoal ? "cukup" : state.types.join(","),
  ].join("|");
}

function exceedsTypeLimit(
  state: SearchState,
  unit: QuestionUnit,
  units: readonly QuestionUnit[],
  maxPerType: number,
): boolean {
  const counts = new Map<string, number>();
  for (const question of [...state.unitIndices.flatMap((index) => units[index]!.questions), ...unit.questions]) {
    const total = (counts.get(question.type) ?? 0) + 1;
    if (total > maxPerType) return true;
    counts.set(question.type, total);
  }
  return false;
}

function searchSelections(
  units: QuestionUnit[],
  count: number,
  taughtGoal: number,
  typeGoal: number,
  maxPerType: number,
): SearchState[] {
  let states: SearchState[] = [{
    unitIndices: [],
    count: 0,
    reviewCount: 0,
    taughtCount: 0,
    types: [],
    rankScore: 0,
  }];
  for (let unitIndex = 0; unitIndex < units.length; unitIndex += 1) {
    const unit = units[unitIndex]!;
    const next = new Map<string, SearchState>();
    for (const state of states) {
      next.set(stateKey(state, taughtGoal, typeGoal), state);
    }
    for (const state of states) {
      const nextCount = state.count + unit.questions.length;
      const nextReviews = state.reviewCount + unit.reviewCount;
      if (nextCount > count || nextReviews > STORY_SESSION_MAX_REVIEWS) continue;
      if (exceedsTypeLimit(state, unit, units, maxPerType)) continue;
      const added: SearchState = {
        unitIndices: [...state.unitIndices, unitIndex],
        count: nextCount,
        reviewCount: nextReviews,
        taughtCount: state.taughtCount + unit.taughtCount,
        types: [...new Set([...state.types, ...unit.questions.map((question) => question.type)])].sort(),
        rankScore: state.rankScore + unit.rank,
      };
      const key = stateKey(added, taughtGoal, typeGoal);
      if (!next.has(key)) next.set(key, added);
    }
    states = [...next.values()];
  }
  return states
    .filter(
      (state) =>
        state.count === count &&
        state.taughtCount >= taughtGoal &&
        state.types.length >= typeGoal,
    )
    .sort((left, right) => left.rankScore - right.rankScore);
}

function canAppendTypeRun(current: Question[], candidate: Question[]): boolean {
  return !hasTypeRunOverTwo([...current.slice(-2), ...candidate]);
}

function arrangeUnits(units: QuestionUnit[], seed: string): Question[] | null {
  if (units.length === 0) return null;
  if (units.some((unit) => hasTypeRunOverTwo(unit.questions))) return null;
  const easyFirst = shuffleWithSeed(units, `${seed}:mudah`).sort(
    (left, right) => left.minimumDifficulty - right.minimumDifficulty,
  );
  for (const first of easyFirst) {
    if (hasTypeRunOverTwo(first.questions)) continue;
    const remaining = shuffleWithSeed(
      units.filter((unit) => unit.key !== first.key),
      `${seed}:urutan`,
    );
    const visit = (current: QuestionUnit[], left: QuestionUnit[]): Question[] | null => {
      if (left.length === 0) return current.flatMap((unit) => unit.questions);
      const questions = current.flatMap((unit) => unit.questions);
      for (let index = 0; index < left.length; index += 1) {
        const candidate = left[index]!;
        if (hasTypeRunOverTwo(candidate.questions)) continue;
        if (!canAppendTypeRun(questions, candidate.questions)) continue;
        const arranged = visit(
          [...current, candidate],
          [...left.slice(0, index), ...left.slice(index + 1)],
        );
        if (arranged) return arranged;
      }
      return null;
    };
    const arranged = visit([first], remaining);
    if (arranged) return arranged;
  }
  return null;
}

function buildSession(
  options: BaseSessionOptions,
  mode: "random" | "level",
  lessonId?: string,
): SessionPlan | null {
  const count = options.count ?? STORY_SESSION_QUESTION_COUNT;
  if (count < 1) return null;
  const units = makeUnits(options, mode, lessonId).filter((unit) => !hasTypeRunOverTwo(unit.questions));
  if (units.reduce((total, unit) => total + unit.questions.length, 0) < count) return null;
  const orderedUnits = orderUnits(units, options.seed);
  const taughtGoal = mode === "level" ? Math.min(LEVEL_SESSION_MIN_TAUGHT, count) : 0;
  const typeGoal = Math.min(STORY_SESSION_MIN_TYPES, count);
  const recent = recentQuestionIds(options.recentSessions ?? []);
  const reviews = options.reviews ?? {};
  const typeLimit = Math.ceil(count * 0.4);
  // Coba bagian teratas dulu. Seluruh bank soal hanya dicari kalau bagian itu tidak cukup.
  const attempts: [QuestionUnit[], number][] = [
    [orderedUnits.slice(0, SEARCH_POOL_SIZE), typeLimit],
    [orderedUnits, typeLimit],
    [orderedUnits, count],
  ];
  for (const [pool, maxPerType] of attempts) for (const candidate of searchSelections(pool, count, taughtGoal, typeGoal, maxPerType)) {
    const selectedUnits = candidate.unitIndices.map((index) => pool[index]!);
    const questions = arrangeUnits(selectedUnits, options.seed);
    if (!questions || hasTypeRunOverTwo(questions)) continue;
    return {
      mode,
      ...(lessonId ? { lessonId } : {}),
      seed: options.seed,
      questions,
      questionIds: questions.map((question) => question.id),
      reviewQuestionIds: questions.filter((question) => reviews[question.id]).map((question) => question.id),
      taughtQuestionIds: lessonId
        ? questions.filter((question) => question.lessonIds?.includes(lessonId)).map((question) => question.id)
        : [],
      recentFallbackQuestionIds: questions.filter((question) => {
        const review = reviews[question.id];
        const due = review ? isReviewDue(review, options.todayKey) : false;
        return recent.has(question.id) && !due;
      }).map((question) => question.id),
    };
  }
  return null;
}

export function buildRandomSession(options: RandomSessionOptions): SessionPlan | null {
  return buildSession(options, "random");
}

export function buildLevelSession(options: LevelSessionOptions): SessionPlan | null {
  return buildSession(options, "level", options.lessonId);
}

export function makeStoryActiveSession(plan: SessionPlan, exam: ExamId): ActiveSession {
  return {
    id: `sesi-${plan.seed}`,
    seed: plan.seed,
    exam,
    questionIds: [...plan.questionIds],
    currentIndex: 0,
    answers: {},
    startedAt: new Date().toISOString(),
    firstPractice: false,
    mode: plan.mode,
    ...(plan.lessonId ? { lessonId: plan.lessonId } : {}),
    retryQueuedIds: [],
    retryAnswers: {},
    usedReactionIds: [],
    storyReactions: {},
  };
}

export interface SessionRetryState {
  questionIds: string[];
  retryQueuedIds: string[];
}

export function createSessionRetryState(questionIds: readonly string[]): SessionRetryState {
  return { questionIds: [...questionIds], retryQueuedIds: [] };
}

export function queueWrongQuestionRetry(
  state: SessionRetryState,
  questionId: string,
  correct: boolean,
): SessionRetryState {
  if (correct || state.retryQueuedIds.includes(questionId) || !state.questionIds.includes(questionId)) {
    return state;
  }
  return {
    questionIds: [...state.questionIds, questionId],
    retryQueuedIds: [...state.retryQueuedIds, questionId],
  };
}

export interface SessionAnswerInput {
  questionId: string;
  correct: boolean;
  previousReview?: ReviewRecord;
  answeredAt: string;
  localDate?: string;
}

export function recordStorySessionAnswer(
  state: SessionRetryState,
  input: SessionAnswerInput,
): { session: SessionRetryState; review: ReviewRecord | null } {
  const answeredAt = new Date(input.answeredAt);
  return {
    session: queueWrongQuestionRetry(state, input.questionId, input.correct),
    review: scheduleReview(
      input.previousReview,
      input.correct,
      answeredAt,
      input.localDate ?? toLocalDateKey(answeredAt),
    ),
  };
}
