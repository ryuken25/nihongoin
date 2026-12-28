import { QUESTION_TYPE_META, type ExamId, type QuestionType } from "@/config/exams";
import type {
  ChatReplyCard,
  LessonLevel,
  OrderingCard,
} from "@/content/lesson-schema";
import type { AudioSegment, Question } from "@/content/schema";
import { getMarkedWords, stripFurigana } from "@/lib/furigana";
import { canWrite, WRITING_UNITS, type WritingLine } from "@/lib/goresan";
import { isQuestionReadyForSession } from "@/lib/lesson-session";
import { shuffleWithSeed } from "@/lib/seeded-random";

export interface WordPairOption {
  pairId: string;
  text: string;
}

export interface WordPairActivity {
  kind: "match_words";
  id: string;
  sourceCardId: string;
  prompt: string;
  terms: WordPairOption[];
  meanings: WordPairOption[];
  pairs: Array<{ pairId: string; reading: string }>;
}

export interface OrderingActivity {
  kind: "urutkan";
  id: string;
  sourceCardId: string;
  prompt: string;
  items: OrderingCard["items"];
  correctOrder: string[];
}

export interface ChatReplyActivity {
  kind: "balas-chat";
  id: string;
  sourceCardId: string;
  prompt: string;
  turns: ChatReplyCard["turns"];
}

export type LightInterludeActivity = WordPairActivity | OrderingActivity | ChatReplyActivity;

export interface SentenceToken {
  id: string;
  choiceIndex: number;
  text: string;
}

export interface TapSentenceActivity {
  kind: "tap_sentence";
  id: string;
  sourceQuestionId: string;
  prompt: string;
  tokens: SentenceToken[];
  correctOrder: number[];
}

export interface ReadyAudioSegment extends AudioSegment {
  audioSrc: string;
}

export interface ListenChooseActivity {
  kind: "listen_choose";
  id: string;
  sourceQuestionId: string;
  prompt: string;
  audioSegments: ReadyAudioSegment[];
  choices: string[];
  answerIndex: number;
}

export interface LightweightActivitySet {
  wordPairs: WordPairActivity[];
  orderings: OrderingActivity[];
  chatReplies: ChatReplyActivity[];
  interludes: LightInterludeActivity[];
  sentenceTaps: TapSentenceActivity[];
  listenChoices: ListenChooseActivity[];
}

export function orderingActivityFromCard(
  card: OrderingCard,
  seed: string,
  activityId = `${card.id}/urutkan`,
): OrderingActivity {
  const correctOrder = card.items.map((item) => item.id);
  let items = shuffleWithSeed(card.items, `${seed}:${card.id}:urutan`);
  if (items.every((item, index) => item.id === correctOrder[index])) {
    items = [...items.slice(1), items[0]!];
  }
  return {
    kind: "urutkan",
    id: activityId,
    sourceCardId: card.id,
    prompt: card.prompt,
    items,
    correctOrder,
  };
}

export function chatReplyActivityFromCard(
  card: ChatReplyCard,
  activityId = `${card.id}/balas-chat`,
): ChatReplyActivity {
  return {
    kind: "balas-chat",
    id: activityId,
    sourceCardId: card.id,
    prompt: card.prompt,
    turns: card.turns,
  };
}

export function buildWordPairActivities(
  lesson: LessonLevel,
  seed: string,
): WordPairActivity[] {
  return lesson.cards.flatMap((card) => {
    if (card.type !== "term") return [];
    const pairs = card.terms.map((term) => ({
      pairId: `${card.id}:${term.id}`,
      word: term.word,
      reading: term.reading,
      meaning: term.meaning,
    }));
    return [{
      kind: "match_words" as const,
      id: `${lesson.id}/${card.id}/pasangkan`,
      sourceCardId: card.id,
      prompt: "Pilih satu kata, lalu artinya.",
      terms: shuffleWithSeed(
        pairs.map((pair) => ({ pairId: pair.pairId, text: pair.word })),
        `${seed}:${card.id}:kata`,
      ),
      meanings: shuffleWithSeed(
        pairs.map((pair) => ({ pairId: pair.pairId, text: pair.meaning })),
        `${seed}:${card.id}:arti`,
      ),
      pairs: pairs.map((pair) => ({ pairId: pair.pairId, reading: pair.reading })),
    }];
  });
}

export function buildTapSentenceActivities(
  questions: readonly Question[],
  seed: string,
): TapSentenceActivity[] {
  return questions.flatMap((question) => {
    if (question.type !== "sentence_ordering") return [];
    return [{
      kind: "tap_sentence" as const,
      id: `${question.id}/susun-ketuk`,
      sourceQuestionId: question.id,
      prompt: "Susun potongan katanya jadi kalimat yang benar.",
      tokens: shuffleWithSeed(
        question.choices.map((choice, choiceIndex) => ({
          id: `${question.id}:token-${choiceIndex}`,
          choiceIndex,
          text: choice.text ?? "",
        })),
        `${seed}:${question.id}:token`,
      ),
      correctOrder: [...question.correctOrder],
    }];
  });
}

export function buildListenChooseActivities(
  questions: readonly Question[],
): ListenChooseActivity[] {
  return questions.flatMap((question) => {
    if (!QUESTION_TYPE_META[question.type].listening || !isQuestionReadyForSession(question)) {
      return [];
    }
    return [{
      kind: "listen_choose" as const,
      id: `${question.id}/dengar-pilih`,
      sourceQuestionId: question.id,
      prompt: question.prompt,
      audioSegments: question.audioSegments.map((segment) => ({
        ...segment,
        audioSrc: segment.audioSrc!,
      })),
      choices: question.choices.map((choice) => choice.text ?? ""),
      answerIndex: question.answerIndex,
    }];
  });
}

export function buildLightweightActivities(
  lesson: LessonLevel,
  questions: readonly Question[],
  seed: string,
): LightweightActivitySet {
  const wordPairs = buildWordPairActivities(lesson, seed);
  const orderings = lesson.cards.flatMap((card) => card.type === "urutkan"
    ? [orderingActivityFromCard(card, seed, `${lesson.id}/${card.id}/urutkan`)]
    : []);
  const chatReplies = lesson.cards.flatMap((card) => card.type === "balas-chat"
    ? [chatReplyActivityFromCard(card, `${lesson.id}/${card.id}/balas-chat`)]
    : []);
  const candidates: LightInterludeActivity[] = [...wordPairs, ...orderings, ...chatReplies];
  const interludes = lesson.cards.flatMap((card) => {
    const activity = candidates.find((candidate) => candidate.sourceCardId === card.id);
    return activity ? [activity] : [];
  });
  return {
    wordPairs,
    orderings,
    chatReplies,
    interludes,
    sentenceTaps: buildTapSentenceActivities(questions, seed),
    listenChoices: buildListenChooseActivities(questions),
  };
}

export interface WritingActivity {
  kind: "tulis";
  id: string;
  prompt: string;
  char: string;
  /** Kata yang tadi muncul, supaya jelas huruf ini dari mana. */
  word: string;
}

/** Jenis soal yang menguji satu kata: katanya ditandai di soal, atau jadi jawabannya. */
const markedWordTypes = new Set<QuestionType>([
  "kanji_reading", "vocabulary_paraphrase", "vocabulary_usage",
  "jft_kanji_reading", "jft_kanji_meaning_usage", "jft_word_meaning",
]);
const answerWordTypes = new Set<QuestionType>([
  "kanji_writing", "word_formation", "vocabulary_context", "jft_word_usage",
]);
const kanjiTypes = new Set<QuestionType>(["kanji_reading", "kanji_writing", "jft_kanji_reading", "jft_kanji_meaning_usage"]);
const MAX_WORD_LENGTH = 12;

const SMALL_KANA = /[ぁぃぅぇぉっゃゅょゎァィゥェォッャュョヮー]/;

const isKanji = (char: string) => /\p{Script=Han}/u.test(char);

export function isKanjiQuestion(question: Pick<Question, "type">): boolean {
  return kanjiTypes.has(question.type);
}

/** Huruf yang bisa dilatih dari satu kata, sesuai urutan dan tanpa dobel. */
export function writableCharacters(word: string): string[] {
  return [...new Set(Array.from(stripFurigana(word)).filter(canWrite))];
}

/** Kata yang diuji soal ini. Memuat jawaban, jadi hanya boleh tampil setelah soalnya dijawab. */
export function testedWord(question: Question): string | null {
  const raw = markedWordTypes.has(question.type)
    ? getMarkedWords(question.prompt)[0]
    : answerWordTypes.has(question.type) ? question.choices[question.answerIndex]?.text : undefined;
  const word = stripFurigana(raw ?? "").trim();
  // Jawaban berupa kalimat bukan kata yang diuji.
  if (!word || word.length > MAX_WORD_LENGTH || /[。、？！\s]/.test(word)) return null;
  return writableCharacters(word).length > 0 ? word : null;
}

const LINES: WritingLine[] = ["n5", "n4", "n3", "n2", "n1"];
const lineByCharacter = new Map(WRITING_UNITS.flatMap((unit) => Array.from(unit.chars, (char) => [char, unit.line] as const)));

/** Kanji yang wajar dilatih di ujian ini. N5 dan JFT boleh naik sampai kanji N4. */
function suitableKanji(char: string, exam: ExamId): boolean {
  const line = lineByCharacter.get(char);
  if (!line || !isKanji(char)) return false;
  return LINES.indexOf(line) <= (exam === "jft" ? 1 : Math.max(1, LINES.indexOf(exam)));
}

/**
 * Selingan menulis satu huruf dari kata yang sudah lewat di sesi ini.
 * Kanji yang masih diuji di soal berikutnya tidak pernah dipilih.
 */
export function buildWritingInterlude({ exam, questions, afterIndex, lesson, seed }: {
  exam: ExamId;
  /** Soal asli sesi, sesuai urutan. */
  questions: readonly Question[];
  afterIndex: number;
  lesson?: LessonLevel | null;
  seed: string;
}): WritingActivity | null {
  const answered = questions.slice(0, afterIndex + 1);
  const upcoming = new Set(questions.slice(afterIndex + 1).flatMap((question) => [
    ...getMarkedWords(question.prompt),
    ...(isKanjiQuestion(question) || answerWordTypes.has(question.type) ? question.choices.map((choice) => stripFurigana(choice.text ?? "")) : []),
  ]).flatMap((word) => Array.from(word)).filter(isKanji));
  const tested = answered.map(testedWord).filter((word): word is string => Boolean(word));
  const taught = (lesson?.cards ?? []).flatMap((card) => card.type === "term" ? card.terms.flatMap((term) => stripFurigana(term.word).split("、")) : []);

  const pick = (words: readonly string[], allowed: (char: string) => boolean): { char: string; word: string } | null => {
    const options = words.flatMap((word) => writableCharacters(word)
      .filter((char) => allowed(char) && !upcoming.has(char))
      .map((char) => ({ char, word })));
    return shuffleWithSeed(options, `${seed}:selingan:tulis`)[0] ?? null;
  };
  const kanji = (char: string) => suitableKanji(char, exam);
  const kana = (char: string) => exam === "n5" && !isKanji(char) && !SMALL_KANA.test(char);
  const found = pick(taught, kanji) ?? pick(tested, kanji) ?? pick(taught, kana) ?? pick(tested, kana);
  if (!found) return null;
  return {
    kind: "tulis",
    id: `tulis/${found.char}`,
    prompt: "Tidak masuk nilai.",
    ...found,
  };
}

/** Selingan menulis di latihan level: di paruh akhir, tidak menempel ke selingan pertama. */
export function writingPositionInLevel(count: number): number | null {
  const position = Math.floor((count * 2) / 3);
  return count >= 5 ? position : null;
}
