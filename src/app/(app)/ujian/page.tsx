import { ExamInfoPage } from "@/components/ExamInfoPage";

export default function UjianPage() {
  return <ExamInfoPage simulationAvailable={process.env.NODE_ENV !== "production"} />;
}
