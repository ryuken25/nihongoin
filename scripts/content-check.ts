import { existsSync } from "node:fs";
import path from "node:path";

import {
  checkContentRoot,
  runFixtureSuite,
  type ValidationIssue,
  type ContentWarning,
} from "../src/content/checker";
import { EXAM_IDS, type ExamId } from "../src/config/exams";

function examFilter(): ExamId[] | undefined {
  const args = process.argv.slice(2);
  const index = args.indexOf("--exam");
  const inline = args.find((arg) => arg.startsWith("--exam="));
  const value = inline?.slice("--exam=".length) ?? (index >= 0 ? args[index + 1] : undefined);
  if (value === undefined) {
    if (index >= 0) throw new Error("--exam membutuhkan daftar ujian, misalnya n5,jft");
    return undefined;
  }
  const exams = value.split(",").map((exam) => exam.trim());
  if (exams.length === 0 || exams.some((exam) => !EXAM_IDS.includes(exam as ExamId))) {
    throw new Error(`Ujian tidak dikenal. Pilihan: ${EXAM_IDS.join(",")}`);
  }
  return [...new Set(exams)] as ExamId[];
}

function printIssues(label: string, issues: ValidationIssue[]) {
  if (issues.length === 0) {
    console.log(`${label}: tidak ada masalah`);
    return;
  }
  console.error(`${label}: ${issues.length} masalah`);
  for (const issue of issues) {
    const location = issue.file ? `${issue.file} ` : "";
    console.error(`- [${issue.code}] ${location}${issue.message}`);
  }
}

function printWarnings(warnings: ContentWarning[]) {
  for (const warning of warnings) {
    const location = warning.file ? `${warning.file} ` : "";
    console.error(`PERINGATAN [${warning.code}] ${location}${warning.message}`);
  }
  if (warnings.length > 0) {
    console.error(`Konten: ${warnings.length} peringatan, tidak menggagalkan pemeriksaan`);
  }
}

function main() {
  const root = process.cwd();
  const contentRoot = path.join(root, "content");
  const publicDir = path.join(root, "public");
  const fixturesDir = path.join(contentRoot, "fixtures");
  const requireQuota = process.argv.includes("--quota");
  const exams = examFilter();

  if (!existsSync(path.join(contentRoot, "mock"))) {
    console.log("SKIP: content/mock tidak ada; validasi dan perbandingan konten simulasi privat dilewati.");
  }

  const contentResult = checkContentRoot(contentRoot, {
    publicDir,
    requireQuota,
    exams,
  });
  printIssues(
    `Konten (${contentResult.counts.practice} latihan, ${contentResult.counts.mock} simulasi, ${contentResult.counts.stimuli} stimulus)`,
    contentResult.issues,
  );
  printWarnings(contentResult.warnings);
  if (requireQuota) {
    for (const collection of ["practice", "mock"] as const) {
      const counts = contentResult.statusCounts[collection];
      console.log(`Status ${collection}: draft=${counts.draft}, ai_checked=${counts.ai_checked}, reviewed=${counts.reviewed}`);
    }
  }

  const fixtureResult = runFixtureSuite(fixturesDir, publicDir);
  printIssues(
    `Fixture (${fixtureResult.validCases} benar, ${fixtureResult.invalidCases} rusak)`,
    fixtureResult.issues,
  );

  if (contentResult.issues.length > 0 || fixtureResult.issues.length > 0) {
    process.exitCode = 1;
  }
}

main();
