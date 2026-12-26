import { checkProjectCopy, verifyCopyFixtures } from "./copy-rules";

const issues = [...checkProjectCopy(process.cwd()), ...verifyCopyFixtures(process.cwd())];
const errors = issues.filter((issue) => issue.severity === "error");
const warnings = issues.filter((issue) => issue.severity === "warning");

for (const issue of issues) {
  const label = issue.severity === "error" ? "GAGAL" : "PERINGATAN";
  console.error(`${label} [${issue.code}] ${issue.file}:${issue.line}:${issue.column} ${issue.message}`);
}

if (errors.length > 0) {
  console.error(`Copy: GAGAL, ${errors.length} pelanggaran dan ${warnings.length} peringatan`);
  process.exitCode = 1;
} else {
  console.log(`Copy: LOLOS, 0 pelanggaran dan ${warnings.length} peringatan. Fixture gagal, peringatan, dan lolos sesuai harapan.`);
}
