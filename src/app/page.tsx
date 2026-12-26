import { RootGuest } from "@/components/RootGuest";
import { loadPracticeContent } from "@/content/practice-reader";

export default function HomePage() {
  const { questions } = loadPracticeContent("n5");
  return <RootGuest questions={questions} />;
}
