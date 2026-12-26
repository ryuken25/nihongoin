import type { ExamId, QuestionType } from "@/config/exams";
import type { Question, Stimulus } from "@/content/schema";
import type { ActiveSession } from "@/lib/guest";

export interface PracticeSelection {
  exam: ExamId;
  section?: string;
  type?: QuestionType;
  count: number;
  questionIds?: string[];
}

export function selectPracticeQuestions(
  questions: Question[],
  selection: PracticeSelection,
): Question[] {
  const filtered = questions
    .filter(
      (question) =>
        question.exam === selection.exam &&
        (!selection.section || question.timedSection === selection.section) &&
        (!selection.type || question.type === selection.type),
    )
    .sort((a, b) => a.order - b.order);

  const blocks: Question[][] = [];
  const blockByStimulus = new Map<string, Question[]>();
  for (const question of filtered) {
    const key = question.stimulusId;
    if (!key) {
      blocks.push([question]);
      continue;
    }
    const existing = blockByStimulus.get(key);
    if (existing) {
      existing.push(question);
    } else {
      const block = [question];
      blockByStimulus.set(key, block);
      blocks.push(block);
    }
  }

  const allowed = selection.questionIds
    ? new Set(selection.questionIds)
    : null;
  const selected: Question[] = [];
  for (const block of blocks) {
    if (allowed && !block.some((question) => allowed.has(question.id))) {
      continue;
    }
    if (selected.length > 0 && selected.length + block.length > selection.count) {
      break;
    }
    selected.push(...block);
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
): ActiveSession | null {
  if (questions.length === 0) {
    return null;
  }
  return {
    id: `sesi-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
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
