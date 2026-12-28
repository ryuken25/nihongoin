import type { ExamId } from "@/config/exams";
import type { QuestionType } from "@/config/exams";
import type { Choice } from "@/content/schema";
import type { PemeranId } from "@/config/pemeran";

export interface MockSectionClock {
  id: string;
  startedAt: number | null;
  deadlineAt: number | null;
}

export interface MockSessionRecord {
  id: string;
  ownerId: string;
  userId: string | null;
  exam: ExamId;
  status: "active" | "submitted";
  startedAt: number;
  submittedAt: number | null;
  activeSectionIndex: number;
  currentQuestionIndex: number;
  questionIds: string[];
  sections: MockSectionClock[];
  answers: Record<string, { choiceIndex: number; answeredAt: number }>;
  markedQuestionIds: string[];
  audioPlays: Record<string, number>;
}

export function mockHistoryId(exam: ExamId, startedAt: number): string {
  return `mock-${exam}-${startedAt}`;
}

export type MockAction =
  | { type: "answer"; questionId: string; choiceIndex: number }
  | { type: "navigate"; questionIndex: number }
  | { type: "navigateSection"; sectionId: string }
  | { type: "finishSection"; sectionId?: string }
  | { type: "mark"; questionId: string; marked: boolean }
  | { type: "playAudio"; questionId: string }
  | { type: "submit"; confirm: boolean };

export interface PublicMockChoice {
  text?: string;
  imageSrc?: string;
  imageAlt?: string;
}

export interface PublicMockQuestion {
  id: string;
  questionIndex: number;
  type: QuestionType;
  timedSection: string;
  scoringSection: string;
  stimulusId?: string;
  order: number;
  prompt: string;
  choices: PublicMockChoice[];
  starPosition?: number;
  audio: { speakers: PemeranId[]; audioSrc?: string } | null;
}

export interface PublicMockStimulus {
  id: string;
  title?: string;
  text: string;
}

export interface MockScorePart {
  id: string;
  label: string;
  correct: number;
  total: number;
  percentage: number;
}

export interface MockResultReview {
  question: PublicMockQuestion;
  selectedIndex: number | null;
  correctIndex: number;
  correct: boolean;
  translation: string;
  explanation: string;
  whyWrong: Array<{ choiceIndex: number; reason: string }>;
  transcript: Array<{ speaker: PemeranId; reading: string; script: string }>;
}

export interface MockResult {
  correct: number;
  total: number;
  percentage: number;
  scoringSections: MockScorePart[];
  timedSections: MockScorePart[];
  focusAreas: string[];
  reviews: MockResultReview[];
  submittedAt: number;
  automatic: boolean;
}

export interface PublicMockSession {
  exam: ExamId;
  status: "active" | "submitted";
  startedAt: number;
  deadlineAt: number;
  submittedAt: number | null;
  serverNow: number;
  activeSectionIndex: number;
  currentQuestionIndex: number;
  totalQuestionCount: number;
  unansweredCount: number;
  questions: PublicMockQuestion[];
  stimuli: PublicMockStimulus[];
  sections: Array<MockSectionClock & {
    label: string;
    firstQuestionIndex: number;
    questionCount: number;
    status: "completed" | "active" | "upcoming";
    canGoBackward: boolean;
    canSkip: boolean;
    canMark: boolean;
    maxAudioPlays: number;
  }>;
  answers: Record<string, number>;
  markedQuestionIds: string[];
  audioPlays: Record<string, number>;
  result: MockResult | null;
}

export function publicChoice(choice: Choice): PublicMockChoice {
  return {
    ...(choice.text === undefined ? {} : { text: choice.text }),
    ...(choice.imageSrc === undefined ? {} : { imageSrc: choice.imageSrc }),
    ...(choice.imageAlt === undefined ? {} : { imageAlt: choice.imageAlt }),
  };
}
