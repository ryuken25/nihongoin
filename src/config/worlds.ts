/** Dunia mengganti warna, pemandangan, dan cuaca di seluruh app. Warnanya ada di src/app/dunia.css. */
export const WORLDS = [
  { id: "langit", name: "Langit cerah", kanji: "青空", level: 1, note: "Gunung bersalju dan laut" },
  { id: "sakura", name: "Sakura", kanji: "桜", level: 1, note: "Musim semi di dekat kastel" },
  { id: "matsuri", name: "Festival", kanji: "祭り", level: 3, note: "Lampion dan matahari sore" },
  { id: "momiji", name: "Musim gugur", kanji: "紅葉", level: 5, note: "Daun merah dan pagoda" },
  { id: "yuki", name: "Salju", kanji: "雪", level: 7, note: "Atap putih dan pohon cemara" },
  { id: "neon", name: "Malam kota", kanji: "夜の街", level: 10, note: "Menara dan lampu gedung" },
] as const;

export type WorldId = (typeof WORLDS)[number]["id"];

export const DEFAULT_WORLD: WorldId = "langit";

export function isWorld(value: unknown): value is WorldId {
  return WORLDS.some((world) => world.id === value);
}

/** Dunia yang baru terbuka saat naik dari satu level ke level lain. */
export function worldsOpenedBetween(before: number, after: number) {
  return WORLDS.filter((world) => world.level > before && world.level <= after);
}
