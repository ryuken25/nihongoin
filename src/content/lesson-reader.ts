import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import type { ExamId } from "@/config/exams";
import {
  LESSON_CATALOG,
  makeLessonId,
  type LessonChapterDefinition,
  type LessonLevelDefinition,
} from "@/config/lessons";
import { levelSlugSchema } from "@/content/lesson-id-schema";
import { lessonLevelSchema, type LessonLevel } from "@/content/lesson-schema";
import { loadPracticeContent } from "@/content/practice-reader";

export interface LessonLevelListing extends LessonLevelDefinition {
  lessonId: string;
  status: "ready" | "preparing";
  cardCount: number;
  questionCount: number;
}

export interface LessonChapterListing
  extends Omit<LessonChapterDefinition, "levels"> {
  levels: LessonLevelListing[];
}

export function lessonContentPath(
  exam: ExamId,
  chapterId: string,
  levelId: string,
  rootDir = process.cwd(),
): string {
  const chapter = levelSlugSchema.parse(chapterId);
  const level = levelSlugSchema.parse(levelId);
  return path.join(rootDir, "content", "lessons", exam, chapter, `${level}.json`);
}

export function loadLessonLevel(
  exam: ExamId,
  chapterId: string,
  levelId: string,
  rootDir = process.cwd(),
): LessonLevel | null {
  const filePath = lessonContentPath(exam, chapterId, levelId, rootDir);
  if (!existsSync(filePath)) return null;
  const data: unknown = JSON.parse(readFileSync(filePath, "utf8"));
  const lesson = lessonLevelSchema.parse(data);
  if (process.env.NODE_ENV === "production" && lesson.status === "draft") return null;
  const expectedId = makeLessonId(exam, chapterId, levelId);
  if (lesson.id !== expectedId) {
    throw new Error(`Materi di ${filePath} memiliki id ${lesson.id}, seharusnya ${expectedId}`);
  }
  return lesson;
}

export function listLessonChapters(
  exam: ExamId,
  rootDir = process.cwd(),
): LessonChapterListing[] {
  const chapters = LESSON_CATALOG.filter((chapter) => chapter.exam === exam);
  if (chapters.length === 0) return [];
  const practice = loadPracticeContent(exam, rootDir);
  return chapters.map((chapter) => ({
    ...chapter,
    levels: chapter.levels.map((level) => {
      const lessonId = makeLessonId(exam, chapter.id, level.id);
      const lesson = loadLessonLevel(exam, chapter.id, level.id, rootDir);
      return {
        ...level,
        title: lesson?.title ?? level.title,
        lessonId,
        status: lesson ? "ready" : "preparing",
        cardCount: lesson?.cards.length ?? 0,
        questionCount: lesson
          ? practice.questions.filter((question) => question.lessonIds?.includes(lessonId)).length
          : 0,
      };
    }),
  }));
}

export function loadLessons(
  exam: ExamId,
  rootDir = process.cwd(),
): LessonLevel[] {
  return LESSON_CATALOG.filter((chapter) => chapter.exam === exam).flatMap((chapter) =>
    chapter.levels.flatMap((level) => {
      const lesson = loadLessonLevel(exam, chapter.id, level.id, rootDir);
      return lesson ? [lesson] : [];
    }),
  );
}
