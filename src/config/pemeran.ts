export const PEMERAN_IDS = [
  "ren",
  "misaki",
  "sota",
  "aoi",
  "tanaka",
  "yamada",
  "sato",
  "narator",
  "stasiun",
  "raka",
  "hana",
  "yuta",
  "kakek",
  "nenek",
  "pochi",
] as const;

export type PemeranId = (typeof PEMERAN_IDS)[number];

export interface Pemeran {
  id: PemeranId;
  name: string;
  role: string;
  portrait: `/pemeran/${PemeranId}.webp`;
  allowedInMock: boolean;
}

function pemeran(
  id: PemeranId,
  name: string,
  role: string,
  allowedInMock = true,
): Pemeran {
  return {
    id,
    name,
    role,
    portrait: `/pemeran/${id}.webp`,
    allowedInMock,
  };
}

export const PEMERAN: Record<PemeranId, Pemeran> = {
  ren: pemeran("ren", "Ren", "Pelajar"),
  misaki: pemeran("misaki", "Misaki", "Teman sekelas"),
  sota: pemeran("sota", "Sota", "Teman"),
  aoi: pemeran("aoi", "Aoi", "Rekan kerja"),
  tanaka: pemeran("tanaka", "Tanaka", "Pengajar"),
  yamada: pemeran("yamada", "Yamada", "Petugas toko"),
  sato: pemeran("sato", "Sato", "Tetangga"),
  narator: pemeran("narator", "Narator", "Narator"),
  stasiun: pemeran("stasiun", "Petugas stasiun", "Pengumuman stasiun"),
  raka: pemeran("raka", "Raka", "Pelajar Indonesia", false),
  hana: pemeran("hana", "Hana", "Adik", false),
  yuta: pemeran("yuta", "Yuta", "Kakak", false),
  kakek: pemeran("kakek", "Kakek", "Kakek", false),
  nenek: pemeran("nenek", "Nenek", "Nenek", false),
  pochi: pemeran("pochi", "Pochi", "Anjing", false),
};

export function isPemeranId(value: string): value is PemeranId {
  return PEMERAN_IDS.includes(value as PemeranId);
}
