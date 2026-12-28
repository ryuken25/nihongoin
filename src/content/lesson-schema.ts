import { z } from "zod";

import { LESSON_THEMES } from "@/config/lessons";
import { lessonIdSchema, levelSlugSchema } from "@/content/lesson-id-schema";
import {
  audioSegmentSchema,
  japaneseTextSchema,
  questionStatusSchema,
  reviewSchema,
} from "@/content/schema";
import { PEMERAN_IDS } from "@/config/pemeran";

const textSchema = z.string().trim().min(1);
const conceptIdSchema = z
  .string()
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Id konsep tidak valid");

const kanaSchema = z
  .string()
  .trim()
  .min(1)
  .refine((value) => /[\u3040-\u30ff]/.test(value), "Bacaan wajib berisi kana")
  .refine((value) => !/[\u3400-\u9fff]/.test(value), "Bacaan tidak boleh berisi kanji");

const cardAudio = z.array(audioSegmentSchema).min(1);

const exampleSchema = z.strictObject({
  japanese: japaneseTextSchema,
  translation: textSchema,
});

const cardBase = {
  id: conceptIdSchema,
  title: textSchema,
  audioSegments: cardAudio,
};

export const hookCardSchema = z.strictObject({
  ...cardBase,
  type: z.literal("hook"),
  speaker: z.enum(["raka", "tanaka"]),
  situation: textSchema,
});

export const termCardSchema = z.strictObject({
  ...cardBase,
  type: z.literal("term"),
  note: textSchema,
  terms: z
    .array(
      z.strictObject({
        id: conceptIdSchema,
        word: japaneseTextSchema,
        reading: kanaSchema,
        meaning: textSchema,
        example: exampleSchema,
        audioSegments: cardAudio,
      }),
    )
    .min(3)
    .max(5),
});

export const patternCardSchema = z.strictObject({
  ...cardBase,
  type: z.literal("pattern"),
  conceptId: conceptIdSchema,
  pattern: japaneseTextSchema,
  form: textSchema,
  whenToUse: textSchema,
  examples: z.array(exampleSchema).length(2),
  indonesianDifference: textSchema,
});

export const mistakeCardSchema = z.strictObject({
  ...cardBase,
  type: z.literal("mistake"),
  mistakes: z
    .array(
      z.strictObject({
        conceptIds: z.array(conceptIdSchema).min(1),
        context: textSchema,
        wrong: japaneseTextSchema,
        reason: textSchema,
        correction: japaneseTextSchema,
      }),
    )
    .min(1),
});

export const checkCardSchema = z
  .strictObject({
    ...cardBase,
    type: z.literal("check"),
    prompt: textSchema,
    choices: z.array(japaneseTextSchema).min(2).max(4),
    answerIndex: z.number().int().min(0),
    explanation: textSchema,
    scored: z.literal(false),
  })
  .superRefine((card, ctx) => {
    if (card.answerIndex >= card.choices.length) {
      ctx.addIssue({
        code: "custom",
        message: "Kunci kartu check di luar rentang pilihan",
        path: ["answerIndex"],
      });
    }
  });

export const recapCardSchema = z.strictObject({
  ...cardBase,
  type: z.literal("recap"),
  points: z.array(textSchema).length(3),
});

export const orderingCardSchema = z
  .strictObject({
    ...cardBase,
    type: z.literal("urutkan"),
    prompt: textSchema,
    items: z
      .array(
        z.strictObject({
          id: conceptIdSchema,
          text: textSchema,
        }),
      )
      .min(4)
      .max(5),
  })
  .superRefine((card, ctx) => {
    if (new Set(card.items.map((item) => item.id)).size !== card.items.length) {
      ctx.addIssue({
        code: "custom",
        message: "Id kartu urutan tidak boleh ganda",
        path: ["items"],
      });
    }
  });

const lineAudioSchema = z.string().regex(/^\/media\//, "Suara baris harus ada di folder media").optional();

const chatChoiceSchema = z.strictObject({
  id: conceptIdSchema,
  text: textSchema,
  translation: textSchema.optional(),
  audioSrc: lineAudioSchema,
});

export const chatReplyCardSchema = z
  .strictObject({
    ...cardBase,
    type: z.literal("balas-chat"),
    prompt: textSchema,
    turns: z
      .array(
        z.strictObject({
          speaker: z.enum(PEMERAN_IDS),
          text: textSchema,
          translation: textSchema.optional(),
          audioSrc: lineAudioSchema,
          choices: z.array(chatChoiceSchema).min(2).max(3),
        }),
      )
      .length(3),
  })
  .superRefine((card, ctx) => {
    card.turns.forEach((turn, turnIndex) => {
      if (new Set(turn.choices.map((choice) => choice.id)).size !== turn.choices.length) {
        ctx.addIssue({
          code: "custom",
          message: "Id pilihan balasan tidak boleh ganda dalam satu giliran",
          path: ["turns", turnIndex, "choices"],
        });
      }
    });
  });

export const dialogCardSchema = z
  .strictObject({
    ...cardBase,
    type: z.literal("dialog"),
    lines: z
      .array(
        z.strictObject({
          speaker: z.enum(PEMERAN_IDS),
          text: textSchema,
          translation: textSchema.optional(),
          audioSrc: lineAudioSchema,
        }),
      )
      .min(2)
      .max(8),
  })
  .superRefine((card, ctx) => {
    if (card.lines.some((line, index) => index > 0 && line.speaker === card.lines[index - 1]?.speaker)) {
      ctx.addIssue({
        code: "custom",
        message: "Penutur dialog harus bergantian",
        path: ["lines"],
      });
    }
  });

export const lessonCardSchema = z.discriminatedUnion("type", [
  hookCardSchema,
  termCardSchema,
  patternCardSchema,
  mistakeCardSchema,
  checkCardSchema,
  recapCardSchema,
  orderingCardSchema,
  chatReplyCardSchema,
  dialogCardSchema,
]);

export const lessonLevelSchema = z
  .strictObject({
    id: lessonIdSchema,
    exam: z.enum(["n5", "n4", "n3", "n2", "n1", "jft"]),
    chapterId: levelSlugSchema,
    levelId: levelSlugSchema,
    title: textSchema,
    goal: textSchema,
    themes: z.array(z.enum(LESSON_THEMES)).min(1),
    prerequisites: z.array(lessonIdSchema).default([]),
    conceptNames: z.record(conceptIdSchema, textSchema).default({}),
    cards: z.array(lessonCardSchema).min(5).max(6),
    version: z.number().int().min(1),
    status: questionStatusSchema,
    review: reviewSchema.optional(),
  })
  .superRefine((lesson, ctx) => {
    if (lesson.id !== `${lesson.exam}/${lesson.chapterId}/${lesson.levelId}`) {
      ctx.addIssue({
        code: "custom",
        message: "Id materi tidak cocok dengan exam, chapterId, dan levelId",
        path: ["id"],
      });
    }
    if (new Set(lesson.cards.map((card) => card.id)).size !== lesson.cards.length) {
      ctx.addIssue({
        code: "custom",
        message: "Id kartu tidak boleh ganda",
        path: ["cards"],
      });
    }
    if (new Set(lesson.themes).size !== lesson.themes.length) {
      ctx.addIssue({
        code: "custom",
        message: "Tema materi tidak boleh ganda",
        path: ["themes"],
      });
    }
    if (
      lesson.status === "reviewed" &&
      (!lesson.review?.checkedAt ||
        lesson.review.checkedVersion !== lesson.version ||
        !lesson.review.method)
    ) {
      ctx.addIssue({
        code: "custom",
        message: "Materi reviewed butuh checkedAt, method, dan checkedVersion yang sesuai",
        path: ["review"],
      });
    }
  });

export function lessonConceptIds(lesson: LessonLevel): Set<string> {
  const concepts = new Set<string>();
  for (const card of lesson.cards) {
    if (card.type === "term") {
      for (const term of card.terms) concepts.add(term.id);
    } else if (card.type === "pattern") {
      concepts.add(card.conceptId);
    } else if (card.type === "mistake") {
      for (const mistake of card.mistakes) {
        for (const conceptId of mistake.conceptIds) concepts.add(conceptId);
      }
    }
  }
  return concepts;
}

export type LessonCard = z.infer<typeof lessonCardSchema>;
export type TermCard = z.infer<typeof termCardSchema>;
export type OrderingCard = z.infer<typeof orderingCardSchema>;
export type ChatReplyCard = z.infer<typeof chatReplyCardSchema>;
export type DialogCard = z.infer<typeof dialogCardSchema>;
export type LessonLevel = z.infer<typeof lessonLevelSchema>;
