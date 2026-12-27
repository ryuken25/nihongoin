import "server-only";

import type { ExamId } from "@/config/exams";
import { loadActivityFile } from "@/content/activity-reader";
import { loadLessons } from "@/content/lesson-reader";
import { loadPracticeContent } from "@/content/practice-reader";
import { loadStories } from "@/content/story-reader";
import { loadVoiceFile } from "@/content/voice-reader";
import type { ExamContentPackage } from "@/lib/exam-content";

export function loadExamContentPackage(
  exam: ExamId,
  rootDir = process.cwd(),
): ExamContentPackage {
  const practice = loadPracticeContent(exam, rootDir);
  return {
    exam,
    questions: practice.questions,
    stimuli: practice.stimuli,
    lessons: loadLessons(exam, rootDir),
    stories: loadStories(exam, rootDir),
    activities: loadActivityFile(exam, rootDir),
    voices: loadVoiceFile(exam, rootDir),
  };
}
