import { z } from "zod";

import type { ExamId } from "@/config/exams";

export const LESSON_THEMES = [
  "konbini",
  "stasiun",
  "klinik",
  "kerja",
  "sekolah",
  "rumah",
  "umum",
] as const;

export type LessonTheme = (typeof LESSON_THEMES)[number];

const levelSlug = "[a-z0-9]+(?:-[a-z0-9]+)*";

export const levelSlugSchema = z
  .string()
  .regex(new RegExp(`^${levelSlug}$`), "Slug level tidak valid");

export const lessonIdSchema = z
  .string()
  .regex(
    new RegExp(`^(?:n5|n4|n3|n2|n1|jft)/${levelSlug}/${levelSlug}$`),
    "Id materi harus berbentuk exam/bab/level",
  );

export interface LessonLevelDefinition {
  id: string;
  title: string;
}

export interface LessonChapterDefinition {
  exam: ExamId;
  id: string;
  title: string;
  levels: readonly LessonLevelDefinition[];
}

export const LESSON_CATALOG: readonly LessonChapterDefinition[] = [
  {
    exam: "n5",
    id: "baru-sampai",
    title: "Baru sampai di Jepang",
    levels: [
      { id: "kenalan", title: "Kenalan" },
      { id: "belanja-konbini", title: "Belanja di konbini" },
      { id: "angka-harga", title: "Angka dan harga" },
      { id: "naik-kereta", title: "Naik kereta" },
      { id: "janjian", title: "Janjian" },
    ],
  },
];

export function makeLessonId(
  exam: ExamId,
  chapterId: string,
  levelId: string,
): string {
  return `${exam}/${chapterId}/${levelId}`;
}
