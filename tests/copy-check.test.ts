import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import {
  checkCopyPath,
  checkCopySource,
  checkProjectCopy,
  inspectCopyValue,
  verifyCopyFixtures,
} from "../scripts/copy-rules";

const root = process.cwd();
const fixtureRoot = path.join(root, "tests", "fixtures", "copy");

describe("pemeriksa copy", () => {
  it("mendeteksi delapan bentuk dash pada fixture gagal", () => {
    const issues = checkCopyPath(path.join(fixtureRoot, "gagal"));
    expect(issues).toHaveLength(8);
    expect(issues.every((issue) => issue.code === "DASH_TERLARANG" && issue.severity === "error")).toBe(true);
    expect(new Set(issues.map((issue) => issue.line)).size).toBe(8);
  });

  it("membedakan peringatan frasa dan label pembahasan dari kegagalan", () => {
    const issues = checkCopyPath(path.join(fixtureRoot, "peringatan"));
    expect(issues.filter((issue) => issue.code === "FRASA_KLISE")).toHaveLength(12);
    expect(issues.filter((issue) => issue.code === "LABEL_PEMBAHASAN")).toHaveLength(2);
    expect(issues.every((issue) => issue.severity === "warning")).toBe(true);
    expect(verifyCopyFixtures(root)).toEqual([]);
  });

  it("menerima tanda panjang Jepang dan mencocokkan frasa per kata utuh", () => {
    expect(checkCopyPath(path.join(fixtureRoot, "lolos"))).toEqual([]);
    expect(inspectCopyValue("Solusinya dijelaskan dan bukan sekadarannya.")).toEqual([]);
    expect(inspectCopyValue("スーパーでコーヒーを買います。〜")).toEqual([]);
    expect(inspectCopyValue("Alasan: pilihan ini sesuai.")).toEqual([]);
    expect(inspectCopyValue("Alasan: pilihan ini sesuai.", { explanation: true })).toMatchObject([
      { code: "LABEL_PEMBAHASAN" },
    ]);
  });

  it("memeriksa literal UI tanpa membaca komentar", () => {
    const source = [
      "// Komentar 0—120 tidak dipindai.",
      "export const title = \"Rentang 0 sampai 120\";",
      "export const japanese = \"スーパー〜\";",
      "export const errorMessage = \"Nilai \\u2014 tidak valid\";",
    ].join("\n");
    const issues = checkCopySource(path.join(root, "contoh.tsx"), source);
    expect(issues).toHaveLength(1);
    expect(issues[0]).toMatchObject({ code: "DASH_TERLARANG", line: 4 });
  });

  it("memastikan konten proyek bersih dan perintah wajib terhubung", () => {
    const issues = checkProjectCopy(root);
    expect(issues.filter((issue) => issue.severity === "error")).toEqual([]);
    const packageJson = JSON.parse(readFileSync(path.join(root, "package.json"), "utf8")) as {
      scripts: Record<string, string>;
    };
    expect(packageJson.scripts["copy:check"]).toBe("tsx scripts/copy-check.ts");
    expect(packageJson.scripts["content:check"]).toContain("npm run copy:check");
    expect(packageJson.scripts.prebuild).toBe("npm run copy:check");
  });
});
