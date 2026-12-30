import { ExamInfoPage } from "@/components/ExamInfoPage";
import { mockExamAvailability, tryoutAvailability } from "@/server/mock/runtime";

export const dynamic = "force-dynamic";

export default async function UjianPage() {
  const [availableExams, tryoutExams] = await Promise.all([mockExamAvailability(), tryoutAvailability()]);
  return <ExamInfoPage simulationAvailable={Boolean(process.env.DATABASE_URL || process.env.DB_CLIENT === "pglite" || process.env.NODE_ENV !== "production")} availableExams={availableExams} tryoutExams={tryoutExams} />;
}
