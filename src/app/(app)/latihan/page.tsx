import { PracticeSetup } from "@/components/PracticeSetup";
import { loadPracticeContent } from "@/content/practice-reader";

export default function LatihanPage() {
  return <PracticeSetup questions={loadPracticeContent("n5").questions} />;
}
