import { PracticeSession } from "@/components/PracticeSession";
import { loadLessons } from "@/content/lesson-reader";
import { loadPracticeContent } from "@/content/practice-reader";
import { loadStories } from "@/content/story-reader";

export default function PracticeSessionPage() {
  const content = loadPracticeContent("n5");
  return <PracticeSession questions={content.questions} stimuli={content.stimuli} lessons={loadLessons("n5")} stories={loadStories("n5")} />;
}
