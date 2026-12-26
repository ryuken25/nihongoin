import { ExamInfoPage } from "@/components/ExamInfoPage";
import { mockExamAvailability } from "@/server/mock/runtime";

export const dynamic = "force-dynamic";

export default async function UjianPage() {
  const availableExams = await mockExamAvailability();
  return <ExamInfoPage simulationAvailable={Boolean(process.env.DATABASE_URL || process.env.DB_CLIENT === "pglite" || process.env.NODE_ENV !== "production")} availableExams={availableExams} />;
}
