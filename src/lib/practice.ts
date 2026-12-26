import type { ExamId, QuestionType } from "@/config/exams";
import type { Question, Stimulus } from "@/content/schema";
import type { ActiveSession } from "@/lib/guest";
import { isReviewDue, toLocalDateKey, type ReviewRecord } from "@/lib/review";

export interface PracticeSelection {
  exam: ExamId;
  section?: string;
  type?: QuestionType;
  count: number;
  questionIds?: string[];
  seed: string;
  todayKey?: string;
  reviews?: Record<string, ReviewRecord>;
  lastAnsweredAt?: Record<string, string>;
}

interface QuestionBlock {
  questions: Question[];
  priority: 0 | 1 | 2;
  oldestAnsweredDay: string;
}

function seededRandom(seed: string): () => number {
  let hash = 2166136261;
  for (let index = 0; index < seed.length; index += 1) {
    hash ^= seed.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  let value = hash >>> 0;
  return () => {
    value += 0x6d2b79f5;
    let result = value;
    result = Math.imul(result ^ (result >>> 15), result | 1);
    result ^= result + Math.imul(result ^ (result >>> 7), result | 61);
    return ((result ^ (result >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffleWithSeed<T>(items: T[], seed: string): T[] {
  const shuffled = [...items];
  const random = seededRandom(seed);
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const other = Math.floor(random() * (index + 1));
    const current = shuffled[index]!;
    shuffled[index] = shuffled[other]!;
    shuffled[other] = current;
  }
  return shuffled;
}

export function createSessionSeed(): string {
  const values = new Uint32Array(2);
  globalThis.crypto.getRandomValues(values);
  return `${Date.now().toString(36)}-${values[0]!.toString(36)}-${values[1]!.toString(36)}`;
}

export const FIRST_PRACTICE_QUESTION_IDS = [
  "n5-draft-001",
  "n5-draft-003",
  "n5-draft-005",
  "n5-draft-008",
  "n5-draft-016",
] as const;

export function selectFirstPracticeQuestions(
  questions: Question[],
  exam: ExamId,
): Question[] {
  return FIRST_PRACTICE_QUESTION_IDS
    .map((id) => questions.find((question) => question.id === id && question.exam === exam))
    .filter((question): question is Question => Boolean(question));
}

export function selectPracticeQuestions(
  questions: Question[],
  selection: PracticeSelection,
): Question[] {
  const todayKey = selection.todayKey ?? toLocalDateKey(new Date());
  const reviews = selection.reviews ?? {};
  const lastAnsweredAt = selection.lastAnsweredAt ?? {};
  const filtered = questions
    .filter(
      (question) =>
        question.exam === selection.exam &&
        (!selection.section || question.timedSection === selection.section) &&
        (!selection.type || question.type === selection.type),
    )
    .sort((a, b) => a.order - b.order);

  const groupedBlocks: Question[][] = [];
  const blockByStimulus = new Map<string, Question[]>();
  for (const question of filtered) {
    const key = question.stimulusId;
    if (!key) {
      groupedBlocks.push([question]);
      continue;
    }
    const existing = blockByStimulus.get(key);
    if (existing) {
      existing.push(question);
    } else {
      const block = [question];
      blockByStimulus.set(key, block);
      groupedBlocks.push(block);
    }
  }

  const allowed = selection.questionIds
    ? new Set(selection.questionIds)
    : null;
  const blocks: QuestionBlock[] = [];
  for (const blockQuestions of groupedBlocks) {
    if (allowed && !blockQuestions.some((question) => allowed.has(question.id))) continue;
    const answeredDays = blockQuestions
      .map((question) => lastAnsweredAt[question.id] ?? reviews[question.id]?.lastReviewedAt)
      .filter((value): value is string => Boolean(value))
      .map((value) => toLocalDateKey(new Date(value)))
      .sort();
    const priority = blockQuestions.some((question) => {
      const review = reviews[question.id];
      return review ? isReviewDue(review, todayKey) : false;
    }) ? 0 : blockQuestions.some((question) => {
      const review = reviews[question.id];
      return !review && !lastAnsweredAt[question.id];
    }) ? 1 : 2;
    blocks.push({ questions: blockQuestions, priority, oldestAnsweredDay: answeredDays[0] ?? "" });
  }

  const orderedBlocks: QuestionBlock[] = [];
  for (const priority of [0, 1] as const) {
    orderedBlocks.push(...shuffleWithSeed(
      blocks.filter((block) => block.priority === priority),
      `${selection.seed}:prioritas-${priority}`,
    ));
  }
  const answeredDays = [...new Set(
    blocks.filter((block) => block.priority === 2).map((block) => block.oldestAnsweredDay),
  )].sort();
  for (const day of answeredDays) {
    orderedBlocks.push(...shuffleWithSeed(
      blocks.filter((block) => block.priority === 2 && block.oldestAnsweredDay === day),
      `${selection.seed}:terjawab-${day}`,
    ));
  }

  const selected: Question[] = [];
  for (const block of orderedBlocks) {
    if (selected.length > 0 && selected.length + block.questions.length > selection.count) {
      continue;
    }
    selected.push(...block.questions);
    if (selected.length >= selection.count) {
      break;
    }
  }
  return selected;
}

export function makeActiveSession(
  questions: Question[],
  exam: ExamId,
  firstPractice = false,
  seed = createSessionSeed(),
): ActiveSession | null {
  if (questions.length === 0) {
    return null;
  }
  return {
    id: `sesi-${seed}`,
    seed,
    exam,
    questionIds: questions.map((question) => question.id),
    currentIndex: 0,
    answers: {},
    startedAt: new Date().toISOString(),
    firstPractice,
  };
}

export function stimulusForQuestion(
  question: Question,
  stimuli: Stimulus[],
): Stimulus | undefined {
  return stimuli.find((stimulus) => stimulus.id === question.stimulusId);
}
