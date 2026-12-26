import path from "node:path";

import {
  checkContentRoot,
  runFixtureSuite,
  type ValidationIssue,
} from "../src/content/checker";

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

function main() {
  const root = process.cwd();
  const contentRoot = path.join(root, "content");
  const publicDir = path.join(root, "public");
  const fixturesDir = path.join(contentRoot, "fixtures");
  const requireQuota = process.argv.includes("--quota");

  const contentResult = checkContentRoot(contentRoot, {
    publicDir,
    requireQuota,
  });
  printIssues(
    `Konten (${contentResult.counts.practice} latihan, ${contentResult.counts.mock} simulasi, ${contentResult.counts.stimuli} stimulus)`,
    contentResult.issues,
  );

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
