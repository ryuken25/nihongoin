import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";

import ts from "typescript";

export type CopyIssueCode =
  | "DASH_TERLARANG"
  | "FRASA_KLISE"
  | "LABEL_PEMBAHASAN"
  | "JSON_TIDAK_VALID"
  | "FIXTURE_COPY_GAGAL";

export interface CopyIssue {
  code: CopyIssueCode;
  severity: "error" | "warning";
  file: string;
  line: number;
  column: number;
  message: string;
}

interface ValueIssue {
  code: "DASH_TERLARANG" | "FRASA_KLISE" | "LABEL_PEMBAHASAN";
  index: number;
  message: string;
}

const DASH_PATTERN = /[—–]|&(?:mdash|ndash);|&#(?:8212|8211);|\\u201[34]/gi;

function wholePhrase(phrase: string): RegExp {
  const source = phrase
    .split(" ")
    .map((word) => word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
    .join("\\s+");
  return new RegExp(`(?<![\\p{L}\\p{N}_])${source}(?![\\p{L}\\p{N}_])`, "giu");
}

const CLICHE_PATTERNS = [
  ["tidak hanya ... tetapi juga", /(?<![\p{L}\p{N}_])tidak\s+hanya\b[\s\S]{0,160}?\btetapi\s+juga(?![\p{L}\p{N}_])/giu],
  ...[
    "bukan sekadar",
    "di era",
    "mari kita",
    "jelajahi",
    "tingkatkan kemampuanmu",
    "solusi",
    "perjalanan belajar",
    "penting untuk diingat",
    "dengan demikian",
    "secara keseluruhan",
    "semangat ya",
  ].map((phrase) => [phrase, wholePhrase(phrase)] as const),
] as const;

const EXPLANATION_LABEL_PATTERN = /(?:^|\n)[\t ]*\p{L}[\p{L}]{0,20}(?:[\t ]+\p{L}[\p{L}]{0,20}){0,3}:[\t ]+\S/gu;

export function inspectCopyValue(
  value: string,
  options: { explanation?: boolean } = {},
): ValueIssue[] {
  const issues: ValueIssue[] = [];
  for (const match of value.matchAll(DASH_PATTERN)) {
    issues.push({
      code: "DASH_TERLARANG",
      index: match.index,
      message: "Gunakan kata sampai atau tanda hubung biasa, bukan em dash/en dash",
    });
  }
  for (const [phrase, pattern] of CLICHE_PATTERNS) {
    const match = pattern.exec(value);
    pattern.lastIndex = 0;
    if (match) {
      issues.push({
        code: "FRASA_KLISE",
        index: match.index,
        message: `Hindari frasa klise ${phrase}`,
      });
    }
  }
  if (options.explanation) {
    const match = EXPLANATION_LABEL_PATTERN.exec(value);
    EXPLANATION_LABEL_PATTERN.lastIndex = 0;
    if (match) {
      issues.push({
        code: "LABEL_PEMBAHASAN",
        index: match.index,
        message: "Tulis pembahasan sebagai kalimat biasa tanpa pola Label: isi",
      });
    }
  }
  return issues;
}

function displayPath(filePath: string): string {
  return path.relative(process.cwd(), filePath).split(path.sep).join("/");
}

function location(source: string, index: number): { line: number; column: number } {
  const before = source.slice(0, Math.max(0, index));
  const lines = before.split("\n");
  return { line: lines.length, column: (lines.at(-1)?.length ?? 0) + 1 };
}

function makeIssue(
  filePath: string,
  source: string,
  finding: ValueIssue,
  baseIndex = 0,
): CopyIssue {
  const point = location(source, baseIndex + finding.index);
  return {
    code: finding.code,
    severity: finding.code === "DASH_TERLARANG" ? "error" : "warning",
    file: displayPath(filePath),
    ...point,
    message: finding.message,
  };
}

function checkTypeScript(filePath: string, source: string): CopyIssue[] {
  const kind = filePath.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS;
  const sourceFile = ts.createSourceFile(filePath, source, ts.ScriptTarget.ES2022, true, kind);
  const issues: CopyIssue[] = [];
  const visit = (node: ts.Node) => {
    if (
      ts.isStringLiteral(node) ||
      ts.isNoSubstitutionTemplateLiteral(node) ||
      ts.isTemplateHead(node) ||
      ts.isTemplateMiddle(node) ||
      ts.isTemplateTail(node) ||
      ts.isJsxText(node)
    ) {
      const start = node.getStart(sourceFile);
      const raw = source.slice(start, node.getEnd());
      for (const finding of inspectCopyValue(raw)) {
        if (finding.code === "DASH_TERLARANG") {
          issues.push(makeIssue(filePath, source, finding, start));
        }
      }
      const text = ts.isJsxText(node) ? raw : "text" in node ? node.text : raw;
      for (const finding of inspectCopyValue(text)) {
        if (finding.code !== "DASH_TERLARANG") {
          issues.push(makeIssue(filePath, source, finding, start));
        }
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(sourceFile);
  return issues;
}

function checkJson(filePath: string, source: string): CopyIssue[] {
  const issues: CopyIssue[] = [];
  const stringPattern = /"(?:\\[\s\S]|[^"\\])*"/g;
  for (const match of source.matchAll(stringPattern)) {
    for (const finding of inspectCopyValue(match[0])) {
      if (finding.code === "DASH_TERLARANG") {
        issues.push(makeIssue(filePath, source, finding, match.index));
      }
    }
  }

  let data: unknown;
  try {
    data = JSON.parse(source);
  } catch (error) {
    const point = location(source, 0);
    return [...issues, {
      code: "JSON_TIDAK_VALID",
      severity: "error",
      file: displayPath(filePath),
      ...point,
      message: error instanceof Error ? error.message : String(error),
    }];
  }

  const visit = (value: unknown, explanation = false) => {
    if (typeof value === "string") {
      for (const finding of inspectCopyValue(value, { explanation })) {
        if (finding.code === "DASH_TERLARANG") continue;
        const encoded = JSON.stringify(value);
        const index = Math.max(0, source.indexOf(encoded) + 1);
        issues.push(makeIssue(filePath, source, finding, index));
      }
      return;
    }
    if (Array.isArray(value)) {
      for (const item of value) visit(item, explanation);
      return;
    }
    if (typeof value === "object" && value !== null) {
      for (const [key, item] of Object.entries(value)) {
        visit(item, explanation || key === "explanation" || key === "whyWrong");
      }
    }
  };
  visit(data);
  return issues;
}

function checkCss(filePath: string, source: string): CopyIssue[] {
  const issues: CopyIssue[] = [];
  const contentPattern = /content\s*:\s*("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')/gi;
  for (const match of source.matchAll(contentPattern)) {
    const value = match[1];
    if (!value) continue;
    const base = match.index + match[0].indexOf(value);
    for (const finding of inspectCopyValue(value)) {
      issues.push(makeIssue(filePath, source, finding, base));
    }
  }
  return issues;
}

export function checkCopySource(filePath: string, source: string): CopyIssue[] {
  if (/\.[cm]?tsx?$/.test(filePath)) return checkTypeScript(filePath, source);
  if (filePath.endsWith(".json")) return checkJson(filePath, source);
  if (filePath.endsWith(".css")) return checkCss(filePath, source);
  return [];
}

function filesUnder(root: string): string[] {
  if (!existsSync(root)) return [];
  if (statSync(root).isFile()) return [root];
  const files: string[] = [];
  for (const entry of readdirSync(root, { withFileTypes: true })) {
    const target = path.join(root, entry.name);
    if (entry.isDirectory()) files.push(...filesUnder(target));
    else if (entry.isFile()) files.push(target);
  }
  return files;
}

export function checkCopyPath(root: string): CopyIssue[] {
  const files = filesUnder(root)
    .filter((file) => /\.(?:[cm]?tsx?|json|css)$/.test(file))
    .filter((file) => !/(?:^|\/)content\/fixtures\//.test(displayPath(file)))
    .sort();
  return files.flatMap((file) => checkCopySource(file, readFileSync(file, "utf8")));
}

export function checkProjectCopy(projectRoot: string): CopyIssue[] {
  return [path.join(projectRoot, "src"), path.join(projectRoot, "content")]
    .flatMap((root) => checkCopyPath(root))
    .sort((left, right) => left.file.localeCompare(right.file) || left.line - right.line);
}

export function verifyCopyFixtures(projectRoot: string): CopyIssue[] {
  const root = path.join(projectRoot, "tests", "fixtures", "copy");
  const failed = checkCopyPath(path.join(root, "gagal"));
  const warning = checkCopyPath(path.join(root, "peringatan"));
  const passed = checkCopyPath(path.join(root, "lolos"));
  const problems: string[] = [];
  if (failed.filter((issue) => issue.code === "DASH_TERLARANG").length < 8) {
    problems.push("fixture gagal tidak mendeteksi delapan bentuk dash");
  }
  if (failed.some((issue) => issue.severity === "warning")) {
    problems.push("fixture gagal menghasilkan peringatan yang tidak diharapkan");
  }
  if (
    !warning.some((issue) => issue.code === "FRASA_KLISE") ||
    !warning.some((issue) => issue.code === "LABEL_PEMBAHASAN") ||
    warning.some((issue) => issue.severity === "error")
  ) {
    problems.push("fixture peringatan tidak sesuai");
  }
  if (passed.length > 0) problems.push("fixture lolos menghasilkan temuan");
  return problems.map((message, index) => ({
    code: "FIXTURE_COPY_GAGAL" as const,
    severity: "error" as const,
    file: "tests/fixtures/copy",
    line: index + 1,
    column: 1,
    message,
  }));
}
