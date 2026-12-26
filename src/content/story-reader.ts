import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";

import type { ExamId } from "@/config/exams";
import { storySchema, type LessonStory } from "@/content/story-schema";

export function loadStories(
  exam: ExamId,
  rootDir = process.cwd(),
): LessonStory[] {
  const directory = path.join(rootDir, "content", "stories", exam);
  if (!existsSync(directory)) return [];
  return readdirSync(directory, { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith(".json"))
    .sort((left, right) => left.name.localeCompare(right.name))
    .map((entry) => {
      const data: unknown = JSON.parse(readFileSync(path.join(directory, entry.name), "utf8"));
      return storySchema.parse(data);
    });
}

export function loadStoryForLesson(
  lessonId: string,
  rootDir = process.cwd(),
): LessonStory | null {
  const exam = lessonId.split("/")[0] as ExamId;
  return loadStories(exam, rootDir).find((story) => story.lessonId === lessonId) ?? null;
}
