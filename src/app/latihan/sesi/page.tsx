import { PracticeSession } from "@/components/PracticeSession";
import { loadPracticeContent } from "@/content/practice-reader";

export default function PracticeSessionPage() {
  const content = loadPracticeContent("n5");
  return <PracticeSession questions={content.questions} stimuli={content.stimuli} />;
}
