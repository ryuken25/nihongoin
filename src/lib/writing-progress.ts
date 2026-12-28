import type { ExamId } from "@/config/exams";
import { WRITING_UNITS, unitsOfLine, writingUnit, type WritingLine, type WritingUnit } from "@/lib/goresan";
import type { EarnedStamp, GuestState } from "@/lib/guest";
import { toLocalDateKey } from "@/lib/review";

type Stamps = Record<string, EarnedStamp>;

/** Isi satu peta menulis: hiragana dan katakana jadi satu, kanji per level. */
export type WritingMapId = "kana" | "n5" | "n4" | "n3" | "n2" | "n1";

export const WRITING_MAPS: readonly WritingMapId[] = ["kana", "n5", "n4", "n3", "n2", "n1"];

const STAMP_ID = "tulis";
const PREFIX = `${STAMP_ID}/`;

export function writingLessonId(unitId: string): string {
  return `${PREFIX}${unitId}`;
}

export function isWritingMap(value: string): value is WritingMapId {
  return (WRITING_MAPS as readonly string[]).includes(value);
}

export function mapOfLine(line: WritingLine): WritingMapId {
  return line === "hiragana" || line === "katakana" ? "kana" : line;
}

export function unitsOfMap(map: WritingMapId): WritingUnit[] {
  return map === "kana" ? [...unitsOfLine("hiragana"), ...unitsOfLine("katakana")] : unitsOfLine(map);
}

/** Cap pertama yang disimpan. Mengulang unit yang sama tidak mengganti tanggalnya. */
export function finishWritingUnit(state: GuestState, unitId: string, earnedAt: string): GuestState {
  const lessonId = writingLessonId(unitId);
  if (state.stamps[lessonId]) return state;
  return { ...state, stamps: { ...state.stamps, [lessonId]: { id: STAMP_ID, lessonId, earnedAt } } };
}

export function writingStamp(stamps: Stamps, unitId: string): EarnedStamp | undefined {
  return stamps[writingLessonId(unitId)];
}

export function finishedUnits(stamps: Stamps, units: readonly WritingUnit[]): number {
  return units.filter((unit) => writingStamp(stamps, unit.id)).length;
}

/** Unit pertama yang belum dicap. */
export function nextWritingUnit(stamps: Stamps, units: readonly WritingUnit[]): WritingUnit | undefined {
  return units.find((unit) => !writingStamp(stamps, unit.id));
}

/** Unit yang sudah dicap pada satu hari, menurut jam di perangkat. */
export function writingUnitsOn(stamps: Stamps, dateKey: string): number {
  return Object.values(stamps).filter((stamp) => {
    if (!stamp.lessonId.startsWith(PREFIX)) return false;
    const earned = new Date(stamp.earnedAt);
    return !Number.isNaN(earned.getTime()) && toLocalDateKey(earned) === dateKey;
  }).length;
}

/** Hari belajar: ada soal yang dijawab atau ada unit menulis yang selesai. */
export function isStudyDay(state: Pick<GuestState, "activity" | "stamps">, dateKey: string): boolean {
  return (state.activity[dateKey]?.answered ?? 0) > 0 || writingUnitsOn(state.stamps, dateKey) > 0;
}

/** Kanji untuk ujian yang sedang dipilih. JFT-Basic memakai kanji N5, lalu N4. */
export function kanjiMapOf(exam: ExamId, stamps: Stamps): Exclude<WritingMapId, "kana"> {
  if (exam !== "jft") return exam;
  return nextWritingUnit(stamps, unitsOfMap("n5")) ? "n5" : "n4";
}

/** Pemula N5 dan JFT-Basic ditawari kana dulu sampai semuanya selesai. */
export function kanaComesFirst(exam: ExamId, stamps: Stamps): boolean {
  return (exam === "n5" || exam === "jft") && nextWritingUnit(stamps, unitsOfMap("kana")) !== undefined;
}

export function defaultWritingMap(exam: ExamId, stamps: Stamps): WritingMapId {
  return kanaComesFirst(exam, stamps) ? "kana" : kanjiMapOf(exam, stamps);
}

/** Peta yang sedang dibuka menurut alamat halaman, atau null di luar bagian menulis. */
export function writingMapOfPath(pathname: string, exam: ExamId, stamps: Stamps): WritingMapId | null {
  const match = /^\/menulis(?:\/([^/]+))?\/?$/u.exec(pathname);
  if (!match) return null;
  const slug = match[1];
  if (!slug) return defaultWritingMap(exam, stamps);
  if (isWritingMap(slug)) return slug;
  const unit = writingUnit(slug);
  return unit ? mapOfLine(unit.line) : null;
}

/** Unit setelah ini di jalur yang sama. Dari hiragana terakhir lanjut ke katakana. */
export function unitAfter(unitId: string): WritingUnit | undefined {
  const index = WRITING_UNITS.findIndex((unit) => unit.id === unitId);
  const unit = WRITING_UNITS[index];
  const following = WRITING_UNITS[index + 1];
  return unit && following && mapOfLine(unit.line) === mapOfLine(following.line) ? following : undefined;
}

/** Urutan acak untuk menulis dari ingatan. Huruf yang baru saja ditulis tidak langsung ditanya lagi. */
export function recallOrder<T>(items: readonly T[], random: () => number = Math.random): T[] {
  const order = [...items];
  for (let index = order.length - 1; index > 0; index -= 1) {
    const other = Math.floor(random() * (index + 1));
    [order[index], order[other]] = [order[other]!, order[index]!];
  }
  if (order.length > 1 && order[0] === items.at(-1)) order.push(order.shift()!);
  return order;
}

/** "い.る" jadi "い(る)". Titik di KANJIDIC2 memisahkan bagian yang ditulis dengan kana. */
export function formatKun(reading: string): string {
  const [stem, tail] = reading.split(".");
  return tail ? `${stem}(${tail})` : reading;
}

const KANA_ONLY = /^[ぁ-ゖァ-ヺー]+$/u;

/**
 * Tulis kata dengan format furigana app ini, supaya bacaan hanya muncul di atas kanji.
 * `hide` mengganti satu huruf dengan kotak kosong untuk soal menulis dari ingatan.
 */
export function wordWithReading(text: string, reading: string, hide?: string): string {
  const show = (part: string) => hide ? part.replaceAll(hide, "□") : part;
  if (KANA_ONLY.test(text)) return show(text);
  const parts = text.match(/[ぁ-ゖァ-ヺー]+|[^ぁ-ゖァ-ヺー]+/gu) ?? [];
  const pattern = parts.map((part) => KANA_ONLY.test(part) ? part : "(.+?)").join("");
  const found = new RegExp(`^${pattern}$`, "u").exec(reading);
  if (!found) return `{${show(text)}|${reading}}`;
  let group = 0;
  return parts.map((part) => KANA_ONLY.test(part) ? show(part) : `{${show(part)}|${found[(group += 1)]}}`).join("");
}
