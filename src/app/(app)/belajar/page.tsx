import { HomeDashboard } from "@/components/HomeDashboard";
import { loadPracticeContent } from "@/content/practice-reader";

export default function BelajarPage() {
  return <HomeDashboard questions={loadPracticeContent("n5").questions} />;
}
