import { z } from "zod";

import { lessonIdSchema } from "@/config/lessons";

const textSchema = z.string().trim().min(1);

const storyLineSchema = z.strictObject({
  speaker: z.enum(["narator", "raka", "tanaka"]),
  text: textSchema,
  translation: textSchema.optional(),
});

export const storyReactionSchema = storyLineSchema.extend({
  id: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  outcome: z.enum(["correct", "incorrect"]),
});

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
      motif: z.literal("onigiri"),
      label: z.literal("コンビニ"),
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
  });

export type StoryLine = z.infer<typeof storyLineSchema>;
export type StoryReaction = z.infer<typeof storyReactionSchema>;
export type LessonStory = z.infer<typeof storySchema>;
