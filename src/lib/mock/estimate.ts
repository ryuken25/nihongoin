import { JFT_LEVEL_THRESHOLDS, passCriteria, scoringSections, type ExamId } from "@/config/exams";
import type { MockEstimate } from "@/lib/mock/types";

/**
 * Perkiraan nilai dari persentase benar tiap kelompok. Ujian asli menimbang
 * tingkat kesulitan soal, jadi angka ini hanya gambaran.
 */
export function estimateScore(
  exam: ExamId,
  answers: ReadonlyArray<{ scoringSection: string; correct: boolean }>,
): MockEstimate {
  const pass = passCriteria[exam];
  const sections = scoringSections[exam].map((section) => {
    const own = answers.filter((answer) => exam === "jft" || answer.scoringSection === section.id);
    const correct = own.filter((answer) => answer.correct).length;
    const low = section.minPossibleScore ?? 0;
    return {
      id: section.id,
      label: section.label,
      score: own.length ? Math.round(low + (correct / own.length) * (section.maxScore - low)) : low,
      max: section.maxScore,
      minimum: pass?.sectionMinimums?.[section.id] ?? null,
      correct,
      total: own.length,
    };
  });
  const total = sections.reduce((sum, section) => sum + section.score, 0);
  const level = exam === "jft"
    ? [...JFT_LEVEL_THRESHOLDS].reverse().find((item) => total >= item.minScore)?.level ?? null
    : null;
  return {
    total,
    max: sections.reduce((sum, section) => sum + section.max, 0),
    passScore: pass?.passScore ?? null,
    passed: pass
      ? total >= pass.passScore && sections.every((section) => section.minimum === null || section.score >= section.minimum)
      : level !== null,
    level,
    sections,
  };
}
