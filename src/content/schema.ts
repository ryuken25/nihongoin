import { z } from "zod";

import {
  EXAM_IDS,
  QUESTION_TYPE_META,
  isQuestionTypeAllowedForExam,
  type QuestionType,
} from "@/config/exams";
import { LESSON_THEMES } from "@/config/lessons";
import { lessonIdSchema } from "@/content/lesson-id-schema";
import { PEMERAN_IDS } from "@/config/pemeran";
import { isValidFuriganaSyntax } from "@/lib/furigana";

const furiganaMessage = "Format furigana tidak valid";

export const japaneseTextSchema = z
  .string()
  .trim()
  .min(1)
  .refine((value) => isValidFuriganaSyntax(value), {
    message: furiganaMessage,
  });

export const choiceModeSchema = z.enum(["text", "image", "audioOnly"]);
export const questionStatusSchema = z.enum([
  "draft",
  "ai_checked",
  "reviewed",
]);

export const choiceSchema = z
  .strictObject({
    text: japaneseTextSchema.optional(),
    imageSrc: z.string().trim().min(1).optional(),
    imageAlt: z.string().trim().min(1).optional(),
    audioSrc: z.string().trim().min(1).optional(),
  })
  .superRefine((choice, ctx) => {
    if (choice.imageSrc && !choice.imageAlt) {
      ctx.addIssue({
        code: "custom",
        message: "Pilihan gambar wajib punya imageAlt",
        path: ["imageAlt"],
      });
    }
    if (choice.imageAlt && !choice.imageSrc) {
      ctx.addIssue({
        code: "custom",
        message: "imageAlt butuh imageSrc",
        path: ["imageSrc"],
      });
    }
    if (!choice.text && !choice.imageSrc && !choice.audioSrc) {
      ctx.addIssue({
        code: "custom",
        message: "Pilihan harus punya teks, gambar, atau audio",
        path: [],
      });
    }
  });

export const audioSegmentSchema = z
  .strictObject({
    speaker: z.enum(PEMERAN_IDS),
    reading: z
      .string()
      .trim()
      .min(1)
      .refine((value) => /[\u3040-\u30ff]/.test(value), {
        message: "Reading wajib berisi kana",
      })
      .refine((value) => !/[\u3400-\u9fff]/.test(value), {
        message: "Reading tidak boleh berisi kanji",
      }),
    script: japaneseTextSchema,
    audioSrc: z.string().trim().min(1).optional(),
    startMs: z.number().int().min(0).optional(),
    endMs: z.number().int().min(0).optional(),
  })
  .superRefine((segment, ctx) => {
    if (
      segment.startMs !== undefined &&
      segment.endMs !== undefined &&
      segment.endMs < segment.startMs
    ) {
      ctx.addIssue({
        code: "custom",
        message: "endMs tidak boleh lebih kecil dari startMs",
        path: ["endMs"],
      });
    }
  });

export const whyWrongSchema = z.strictObject({
  choiceIndex: z.number().int().min(0),
  reason: z.string().trim().min(1),
});

export const reviewSchema = z.strictObject({
  checkedAt: z.string().trim().min(1).optional(),
  checkedVersion: z.number().int().min(1).optional(),
  method: z.string().trim().min(1).optional(),
  notes: z.string().trim().min(1).optional(),
  starOrderChecks: z.array(z.string().trim().min(1)).optional(),
});

const baseQuestionShape = {
  id: z
    .string()
    .trim()
    .min(1)
    .regex(/^[a-z0-9][a-z0-9_-]*$/, {
      message: "Id hanya boleh huruf kecil, angka, minus, dan garis bawah",
    }),
  exam: z.enum(EXAM_IDS),
  timedSection: z.string().trim().min(1),
  scoringSection: z.string().trim().min(1),
  groupId: z.string().trim().min(1).optional(),
  stimulusId: z.string().trim().min(1).optional(),
  order: z.number().int().min(1),
  prompt: japaneseTextSchema,
  choices: z.array(choiceSchema).min(2).max(4),
  answerIndex: z.number().int().min(0),
  translation: z.string().trim().min(1),
  explanation: japaneseTextSchema,
  whyWrong: z.array(whyWrongSchema).default([]),
  evidence: z.string().trim().min(1),
  tags: z.array(z.string().trim().min(1)).min(1),
  difficulty: z.number().int().min(1).max(5),
  version: z.number().int().min(1),
  status: questionStatusSchema,
  review: reviewSchema.optional(),
  lessonIds: z.array(lessonIdSchema).min(1).max(20).optional(),
  themes: z.array(z.enum(LESSON_THEMES)).min(1).max(LESSON_THEMES.length).optional(),
  choiceMode: choiceModeSchema.default("text"),
  audioSegments: z.array(audioSegmentSchema).default([]),
};

function makeVariant<
  TType extends QuestionType,
  TOverrides extends z.ZodRawShape = Record<never, never>,
>(type: TType, overrides: TOverrides = {} as TOverrides) {
  const meta = QUESTION_TYPE_META[type];
  const shared = {
    ...baseQuestionShape,
    type: z.literal(type),
  };

  return z.strictObject({
    ...shared,
    ...(meta.listening
      ? { audioSegments: z.array(audioSegmentSchema).min(1) }
      : {}),
    ...(meta.requiresStimulus
      ? { stimulusId: z.string().trim().min(1) }
      : {}),
    ...overrides,
  });
}

const variants = [
  makeVariant("kanji_reading"),
  makeVariant("kanji_writing"),
  makeVariant("word_formation"),
  makeVariant("vocabulary_context"),
  makeVariant("vocabulary_paraphrase"),
  makeVariant("vocabulary_usage"),
  makeVariant("grammar_form"),
  makeVariant("sentence_ordering", {
    starPosition: z.number().int().min(1).max(4),
    correctOrder: z.array(z.number().int().min(0)).length(4),
  }),
  makeVariant("grammar_in_text"),
  makeVariant("reading_short"),
  makeVariant("reading_medium"),
  makeVariant("reading_long"),
  makeVariant("reading_compare"),
  makeVariant("reading_main_idea"),
  makeVariant("reading_information"),
  makeVariant("listening_task"),
  makeVariant("listening_specific"),
  makeVariant("listening_gist"),
  makeVariant("listening_situation"),
  makeVariant("listening_quick_response"),
  makeVariant("listening_integrated"),
  makeVariant("jft_word_meaning"),
  makeVariant("jft_word_usage"),
  makeVariant("jft_kanji_reading"),
  makeVariant("jft_kanji_meaning_usage"),
  makeVariant("jft_conversation_grammar"),
  makeVariant("jft_expression"),
  makeVariant("jft_listening_daily"),
  makeVariant("jft_listening_public"),
  makeVariant("jft_listening_announcement"),
  makeVariant("jft_text_comprehension"),
  makeVariant("jft_information_search"),
];

const questionUnion = z.discriminatedUnion(
  "type",
  variants as [typeof variants[number], ...typeof variants],
);

function checkReview(
  status: "draft" | "ai_checked" | "reviewed",
  review: z.infer<typeof reviewSchema> | undefined,
  version: number,
  type: string | undefined,
  ctx: z.RefinementCtx,
) {
  if (status !== "reviewed") {
    return;
  }
  if (!review?.checkedAt || review.checkedVersion !== version || !review.method) {
    ctx.addIssue({
      code: "custom",
      message:
        "Status reviewed butuh checkedAt, method, dan checkedVersion yang sama dengan version",
      path: ["review"],
    });
    return;
  }
  if (type === "sentence_ordering" && !review.starOrderChecks?.length) {
    ctx.addIssue({
      code: "custom",
      message: "Susun kalimat yang reviewed wajib mencatat starOrderChecks",
      path: ["review", "starOrderChecks"],
    });
  }
}

export const questionSchema = questionUnion.superRefine((question, ctx) => {
  if (question.lessonIds && new Set(question.lessonIds).size !== question.lessonIds.length) {
    ctx.addIssue({
      code: "custom",
      message: "lessonIds tidak boleh ganda",
      path: ["lessonIds"],
    });
  }

  if (question.themes && new Set(question.themes).size !== question.themes.length) {
    ctx.addIssue({
      code: "custom",
      message: "themes tidak boleh ganda",
      path: ["themes"],
    });
  }

  if (!isQuestionTypeAllowedForExam(question.type, question.exam)) {
    ctx.addIssue({
      code: "custom",
      message: "Jenis soal tidak cocok dengan ujian",
      path: ["type"],
    });
  }

  if (question.answerIndex >= question.choices.length) {
    ctx.addIssue({
      code: "custom",
      message: "Kunci di luar rentang pilihan",
      path: ["answerIndex"],
    });
  }

  if (question.choiceMode === "image") {
    question.choices.forEach((choice, index) => {
      if (!choice.imageSrc || !choice.imageAlt) {
        ctx.addIssue({
          code: "custom",
          message: "Pilihan mode gambar wajib punya imageSrc dan imageAlt",
          path: ["choices", index],
        });
      }
    });
  } else {
    question.choices.forEach((choice, index) => {
      if (!choice.text) {
        ctx.addIssue({
          code: "custom",
          message: "Pilihan mode teks wajib punya text",
          path: ["choices", index, "text"],
        });
      }
    });
  }

  if (question.choiceMode === "audioOnly" && question.audioSegments.length === 0) {
    ctx.addIssue({
      code: "custom",
      message: "Mode audioOnly wajib punya audioSegments",
      path: ["audioSegments"],
    });
  }

  checkReview(
    question.status,
    question.review,
    question.version,
    question.type,
    ctx,
  );
});

export const stimulusSchema = z
  .strictObject({
    kind: z.literal("stimulus"),
    id: z
      .string()
      .trim()
      .min(1)
      .regex(/^[a-z0-9][a-z0-9_-]*$/, {
        message: "Id hanya boleh huruf kecil, angka, minus, dan garis bawah",
      }),
    exam: z.enum(EXAM_IDS),
    title: z.string().trim().min(1).optional(),
    text: japaneseTextSchema,
    translation: z.string().trim().min(1),
    version: z.number().int().min(1),
    status: questionStatusSchema,
    review: reviewSchema.optional(),
  })
  .superRefine((stimulus, ctx) => {
    checkReview(
      stimulus.status,
      stimulus.review,
      stimulus.version,
      undefined,
      ctx,
    );
  });

export type Choice = z.infer<typeof choiceSchema>;
export type AudioSegment = z.infer<typeof audioSegmentSchema>;
export type WhyWrong = z.infer<typeof whyWrongSchema>;
export type Review = z.infer<typeof reviewSchema>;
export type Question = z.infer<typeof questionSchema>;
export type Stimulus = z.infer<typeof stimulusSchema>;
