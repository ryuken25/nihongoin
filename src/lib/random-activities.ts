import type { ExamId } from "@/config/exams";
import type { ActivityFile } from "@/content/activity-schema";
import type { Question } from "@/content/schema";
import { stripFurigana } from "@/lib/furigana";
import { shuffleWithSeed } from "@/lib/seeded-random";
import { buildWritingInterlude, type ReadyAudioSegment, type SentenceToken, type WordPairActivity, type WritingActivity } from "@/lib/light-activities";

export interface ListenOrderActivity {
  kind: "listen_order";
  id: string;
  sourceQuestionId: string;
  prompt: string;
  audioSegments: ReadyAudioSegment[];
  tokens: SentenceToken[];
  correctOrder: number[];
}

export type RandomInterludeActivity = WordPairActivity | ListenOrderActivity | WritingActivity;

export interface RandomInterlude {
  afterIndex: number;
  activity: RandomInterludeActivity;
}

export interface BuildRandomInterludesInput {
  exam: ExamId;
  bank: ActivityFile | null | undefined;
  questions: readonly Question[];
  sessionQuestionIds: readonly string[];
  seed: string;
}

function interludePositions(count: number): { first: number; second: number } | null {
  if (count < 4) return null;
  const first = Math.max(1, Math.floor(count / 3));
  const second = Math.min(count - 2, Math.floor((count * 2) / 3));
  return { first, second: Math.max(first + 1, second) };
}

function buildMatchWords(
  exam: ExamId,
  bank: ActivityFile,
  seed: string,
): WordPairActivity | null {
  if (bank.words.length < 5) return null;
  const chosen = shuffleWithSeed(bank.words, `${seed}:selingan:kata:pilih`).slice(0, 5);
  if (new Set(chosen.map((word) => word.id)).size !== 5) return null;
  if (new Set(chosen.map((word) => word.meaning)).size !== 5) return null;
  const pairs = chosen.map((word) => ({
    pairId: word.id,
    text: word.word,
    reading: stripFurigana(word.word),
  }));
  return {
    kind: "match_words",
    id: `aktivitas/${exam}/cocokkan-kata`,
    sourceCardId: `aktivitas-${exam}-kata`,
    prompt: "Cocokkan lima kata dengan artinya. Pilih satu kata lalu artinya.",
    terms: shuffleWithSeed(
      pairs.map((pair) => ({ pairId: pair.pairId, text: pair.text })),
      `${seed}:selingan:kata:istilah`,
    ),
    meanings: shuffleWithSeed(
      chosen.map((word) => ({ pairId: word.id, text: word.meaning })),
      `${seed}:selingan:kata:arti`,
    ),
    pairs: pairs.map((pair) => ({ pairId: pair.pairId, reading: pair.reading })),
  };
}

function buildListenOrder(
  exam: ExamId,
  bank: ActivityFile,
  questions: readonly Question[],
  sessionQuestionIds: readonly string[],
  seed: string,
  afterIndex: number,
): ListenOrderActivity | null {
  const byId = new Map(questions.map((question) => [question.id, question]));
  const eligible = bank.listenOrder.filter((entry) => {
    const question = byId.get(entry.questionId);
    if (!question || question.exam !== exam) return false;
    if (question.audioSegments.length !== 1) return false;
    const segment = question.audioSegments[0];
    if (!segment?.audioSrc || entry.chunks.join("") !== segment.script) return false;
    const index = sessionQuestionIds.indexOf(entry.questionId);
    return index < 0 || index <= afterIndex;
  });
  if (eligible.length === 0) return null;
  const entry = shuffleWithSeed(eligible, `${seed}:selingan:dengar:pilih`)[0]!;
  const question = byId.get(entry.questionId)!;
  const segment = question.audioSegments[0]!;
  const tokens = shuffleWithSeed(
    entry.chunks.map((text, choiceIndex) => ({
      id: `${entry.questionId}:potongan-${choiceIndex}`,
      choiceIndex,
      text,
    })),
    `${seed}:${entry.questionId}:potongan`,
  );
  return {
    kind: "listen_order",
    id: `aktivitas/${exam}/dengar/${entry.questionId}`,
    sourceQuestionId: entry.questionId,
    prompt: "Dengar audio, lalu susun persis seperti yang kamu dengar.",
    audioSegments: [{ ...segment, audioSrc: segment.audioSrc! }],
    tokens,
    correctOrder: entry.chunks.map((_, index) => index),
  };
}

/** Menulis datang paling akhir, sebelum soal penutup. Sesi pendek tidak kebagian supaya tidak kepenuhan. */
function buildRandomWriting(
  exam: ExamId,
  questions: readonly Question[],
  sessionQuestionIds: readonly string[],
  seed: string,
  previousIndex: number,
): RandomInterlude | null {
  const afterIndex = sessionQuestionIds.length - 2;
  if (afterIndex - previousIndex < 2) return null;
  const byId = new Map(questions.map((question) => [question.id, question]));
  const sessionQuestions = sessionQuestionIds.map((id) => byId.get(id));
  // Tanpa isi semua soal, tidak bisa dipastikan hurufnya tidak membocorkan jawaban.
  if (sessionQuestions.some((question) => !question)) return null;
  const activity = buildWritingInterlude({ exam, questions: sessionQuestions as Question[], afterIndex, seed });
  return activity ? { afterIndex, activity } : null;
}

export function buildRandomInterludes(input: BuildRandomInterludesInput): RandomInterlude[] {
  const { exam, bank, questions, sessionQuestionIds, seed } = input;
  const positions = interludePositions(sessionQuestionIds.length);
  if (!positions) return [];
  const interludes: RandomInterlude[] = [];
  const writing = buildRandomWriting(exam, questions, sessionQuestionIds, seed, positions.second);
  if (writing) interludes.push(writing);
  if (!bank) return interludes;
  const match = buildMatchWords(exam, bank, seed);
  if (match) {
    interludes.push({ afterIndex: positions.first, activity: match });
  }
  const listen = buildListenOrder(
    exam,
    bank,
    questions,
    sessionQuestionIds,
    seed,
    positions.second,
  );
  if (listen) {
    interludes.push({ afterIndex: positions.second, activity: listen });
  }
  return interludes.sort((left, right) => left.afterIndex - right.afterIndex);
}
