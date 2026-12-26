import { notFound } from "next/navigation";

import { LessonReader } from "@/components/LessonReader";
import { EXAM_IDS, type ExamId } from "@/config/exams";
import { LESSON_CATALOG } from "@/config/lessons";
import { loadLessonLevel } from "@/content/lesson-reader";
import { loadPracticeContent } from "@/content/practice-reader";

export default async function LessonMaterialPage({ params }: {
  params: Promise<{ exam: string; chapter: string; level: string }>;
}) {
  const { exam: examParam, chapter, level } = await params;
  if (!EXAM_IDS.includes(examParam as ExamId)) notFound();
  const exam = examParam as ExamId;
  const knownLevel = LESSON_CATALOG.some((item) => item.exam === exam && item.id === chapter && item.levels.some((entry) => entry.id === level));
  if (!knownLevel) notFound();
  const lesson = loadLessonLevel(exam, chapter, level);
  if (!lesson) notFound();
  return <LessonReader lesson={lesson} questions={loadPracticeContent(exam).questions} />;
}
