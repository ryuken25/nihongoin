import { z } from "zod";

import { lessonIdSchema } from "@/content/lesson-id-schema";
import { PEMERAN_IDS } from "@/config/pemeran";

const textSchema = z.string().trim().min(1);

const storyLineSchema = z.strictObject({
  speaker: z.enum(PEMERAN_IDS),
  text: textSchema,
  translation: textSchema.optional(),
});

const questionIdSchema = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);

export const storyReactionSchema = storyLineSchema.extend({
  id: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  outcome: z.enum(["correct", "incorrect"]),
  questionIds: z.array(questionIdSchema).min(1).optional(),
});

export const STAMP_MOTIFS = ["onigiri", "kartu-nama", "koin", "kereta", "jam"] as const;

export const storySchema = z
  .strictObject({
    id: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
    lessonId: lessonIdSchema,
    title: textSchema,
    opening: storyLineSchema,
    reactions: z.array(storyReactionSchema).min(1),
    closing: storyLineSchema,
    stamp: z.strictObject({
      id: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
      shape: z.literal("circle"),
      motif: z.enum(STAMP_MOTIFS),
      label: z
        .string()
        .trim()
        .min(1)
        .max(6)
        .regex(/^[\u3040-\u30ff\u3400-\u9fffー]+$/, "Label stempel harus berupa tulisan Jepang pendek"),
      inkColor: z.string().regex(/^#[0-9a-fA-F]{6}$/),
    }),
  })
  .superRefine((story, ctx) => {
    if (new Set(story.reactions.map((reaction) => reaction.id)).size !== story.reactions.length) {
      ctx.addIssue({
        code: "custom",
        message: "Id reaksi cerita tidak boleh ganda",
        path: ["reactions"],
      });
    }
    story.reactions.forEach((reaction, index) => {
      if (reaction.questionIds && new Set(reaction.questionIds).size !== reaction.questionIds.length) {
        ctx.addIssue({
          code: "custom",
          message: "questionIds reaksi tidak boleh ganda",
          path: ["reactions", index, "questionIds"],
        });
      }
    });
  });

export type StoryLine = z.infer<typeof storyLineSchema>;
export type StoryReaction = z.infer<typeof storyReactionSchema>;
export type LessonStory = z.infer<typeof storySchema>;
