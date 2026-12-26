import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

const genericInstructions = [
  /Pilih cara baca (?:kata|kanji) dalam tanda kutip\./u,
  /Pilih tulisan(?: kanji)? untuk kata dalam tanda kutip\./u,
  /Pilih satu kata yang tepat(?: untuk bagian kosong)?\./u,
  /Pilih kalimat yang bermakna sama dengan /u,
  /Pilih potongan yang masuk pada tanda bintang\./u,
  /Pilih balasan yang tepat untuk /u,
  /Lengkapi (?:jawaban|ucapan|pertanyaan)/u,
];

function questionTranslations(directory: string): Array<{ id: string; translation: string }> {
  return readdirSync(directory)
    .filter((file) => file.endsWith(".json"))
    .flatMap((file) => {
      const parsed: unknown = JSON.parse(readFileSync(path.join(directory, file), "utf8"));
      return (Array.isArray(parsed) ? parsed : [parsed]).flatMap((entry) => {
        if (typeof entry !== "object" || entry === null || !("translation" in entry) || !("whyWrong" in entry)) return [];
        const question = entry as { id?: unknown; translation?: unknown };
        return typeof question.id === "string" && typeof question.translation === "string"
          ? [{ id: question.id, translation: question.translation }]
          : [];
      });
    });
}

const directories = [
  path.join(process.cwd(), "content", "practice", "n5"),
  path.join(process.cwd(), "content", "fixtures", "valid", "practice", "n5"),
];

describe("terjemahan soal N5", () => {
  it("tidak memuat kalimat perintah generik", () => {
    for (const directory of directories) {
      const questions = questionTranslations(directory);
      expect(questions.length).toBeGreaterThan(0);
      for (const question of questions) {
        for (const pattern of genericInstructions) {
          expect(pattern.test(question.translation), `${question.id}: ${question.translation}`).toBe(false);
        }
      }
    }
  });

  it("mempertahankan terjemahan yang memang berupa pertanyaan bacaan atau dengar", () => {
    const translations = questionTranslations(directories[0]!).map((question) => question.translation);
    expect(translations).toContain("Mengapa orang ini kembali ke sekolah pada sore hari?");
    expect(translations).toContain("Bus pukul berapa yang akan dinaiki laki-laki?");
    expect(translations).toContain("Apa yang pertama-tama akan dilakukan perempuan setelah ini?");
  });
});
