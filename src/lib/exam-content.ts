import type { ExamId } from "@/config/exams";
import type { ActivityFile } from "@/content/activity-schema";
import type { LessonLevel } from "@/content/lesson-schema";
import type { Question, Stimulus } from "@/content/schema";
import type { LessonStory } from "@/content/story-schema";

export interface ExamContentPackage {
  exam: ExamId;
  questions: Question[];
  stimuli: Stimulus[];
  lessons: LessonLevel[];
  stories: LessonStory[];
  activities: ActivityFile | null;
}
