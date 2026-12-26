import { HomeDashboard } from "@/components/HomeDashboard";
import { listLessonChapters } from "@/content/lesson-reader";
import { loadPracticeContent } from "@/content/practice-reader";

export default function BelajarPage() {
  return <HomeDashboard questions={loadPracticeContent("n5").questions} chapters={listLessonChapters("n5")} />;
}
