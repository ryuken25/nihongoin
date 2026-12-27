import { HomeDashboard } from "@/components/HomeDashboard";
import { listLessonChapters } from "@/content/lesson-reader";

export default function BelajarPage() {
  return <HomeDashboard chapters={listLessonChapters("n5")} />;
}
