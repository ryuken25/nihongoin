import { ProfilePage } from "@/components/ProfilePage";
import { loadPracticeContent } from "@/content/practice-reader";
import { loadStories } from "@/content/story-reader";

export default function AkuPage() {
  return <ProfilePage questions={loadPracticeContent("n5").questions} stories={loadStories("n5")} />;
}
