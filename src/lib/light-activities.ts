import { QUESTION_TYPE_META } from "@/config/exams";
import type { LessonLevel } from "@/content/lesson-schema";
import type { AudioSegment, Question } from "@/content/schema";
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
  sentenceTaps: TapSentenceActivity[];
  listenChoices: ListenChooseActivity[];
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
      prompt: "Pasangkan kata dengan artinya. Pilih satu item dari tiap sisi.",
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
      prompt: "Ketuk potongan kata sesuai urutan kalimat yang benar.",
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
  return {
    wordPairs: buildWordPairActivities(lesson, seed),
    sentenceTaps: buildTapSentenceActivities(questions, seed),
    listenChoices: buildListenChooseActivities(questions),
  };
}
