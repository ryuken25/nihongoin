import { ProfilePage } from "@/components/ProfilePage";
import { loadPracticeContent } from "@/content/practice-reader";

export default function AkuPage() {
  return <ProfilePage questions={loadPracticeContent("n5").questions} />;
}
