import index from "@/content/goresan.json";

export type WritingLine = "hiragana" | "katakana" | "n5" | "n4" | "n3" | "n2" | "n1";

export interface WritingUnit {
  id: string;
  line: WritingLine;
  title: string;
  /** Huruf di unit ini, berurutan. */
  chars: string;
}

export interface WritingCharacter {
  char: string;
  /** Jalur tiap goresan sesuai urutan, di kotak 109 x 109. Data dari KanjiVG. */
  strokes: string[];
  /** Hanya untuk kana. */
  romaji?: string;
  /** Hanya untuk kanji. */
  meaning?: string;
  on?: string[];
  kun?: string[];
  word?: { text: string; reading: string; meaning: string };
  /** Alamat suara huruf dan suara contoh kata. */
  audio?: string;
  wordAudio?: string;
}

export const WRITING_UNITS = index.units as WritingUnit[];

const unitOfCharacter = new Map<string, WritingUnit>();
for (const unit of WRITING_UNITS) for (const char of unit.chars) if (!unitOfCharacter.has(char)) unitOfCharacter.set(char, unit);

export function unitsOfLine(line: WritingLine): WritingUnit[] {
  return WRITING_UNITS.filter((unit) => unit.line === line);
}

export function writingUnit(id: string): WritingUnit | undefined {
  return WRITING_UNITS.find((unit) => unit.id === id);
}

export function canWrite(char: string): boolean {
  return unitOfCharacter.has(char);
}

const loaded = new Map<string, Promise<WritingCharacter[]>>();

export function loadWritingUnit(id: string): Promise<WritingCharacter[]> {
  let request = loaded.get(id);
  if (!request) {
    request = fetch(`/goresan/${id}.json`).then(async (response) => {
      if (!response.ok) throw new Error("Data goresan belum bisa dimuat");
      return ((await response.json()) as { characters: WritingCharacter[] }).characters;
    });
    // Gagal sekali tidak boleh membuat percobaan berikutnya ikut gagal.
    request.catch(() => loaded.delete(id));
    loaded.set(id, request);
  }
  return request;
}

/** Huruf yang ada datanya saja, sesuai urutan di teks. */
export async function loadWritingCharacters(chars: readonly string[]): Promise<WritingCharacter[]> {
  const found = await Promise.all(chars.map(async (char) => {
    const unit = unitOfCharacter.get(char);
    return unit ? (await loadWritingUnit(unit.id)).find((item) => item.char === char) : undefined;
  }));
  return found.filter((item): item is WritingCharacter => item !== undefined);
}
