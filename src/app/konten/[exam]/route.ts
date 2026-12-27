import { EXAM_IDS, type ExamId } from "@/config/exams";
import { loadExamContentPackage } from "@/content/exam-package";

export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  return EXAM_IDS.map((exam) => ({ exam }));
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ exam: string }> },
) {
  const { exam } = await context.params;
  if (!EXAM_IDS.includes(exam as ExamId)) {
    return Response.json({ message: "Paket konten tidak ditemukan" }, { status: 404 });
  }
  return Response.json(loadExamContentPackage(exam as ExamId), {
    headers: {
      "Cache-Control": "public, max-age=0, must-revalidate",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
