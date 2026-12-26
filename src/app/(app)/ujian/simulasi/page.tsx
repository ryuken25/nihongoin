import { MockSession } from "@/components/MockSession";
import { mockExamAvailability } from "@/server/mock/runtime";

export const dynamic = "force-dynamic";

export default async function MockSessionPage() {
  const availableExams = await mockExamAvailability();
  return <MockSession simulationAvailable={Boolean(process.env.DATABASE_URL || process.env.DB_CLIENT === "pglite" || process.env.NODE_ENV !== "production")} availableExams={availableExams} />;
}
