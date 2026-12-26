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
  ren: pemeran("ren", "Ren", "Pekerja kantor"),
  misaki: pemeran("misaki", "Misaki", "Pegawai toko bunga"),
  sota: pemeran("sota", "Sota", "Anak SMP"),
  aoi: pemeran("aoi", "Aoi", "Mahasiswi"),
  tanaka: pemeran("tanaka", "Pak Tanaka", "Penjaga toko"),
  yamada: pemeran("yamada", "Bu Yamada", "Guru"),
  sato: pemeran("sato", "Suster Sato", "Perawat klinik"),
  narator: pemeran("narator", "Narator", "Pembaca soal"),
  stasiun: pemeran("stasiun", "Petugas stasiun", "Pengumuman kereta"),
  raka: pemeran("raka", "Raka", "Kerja di Jepang", false),
  hana: pemeran("hana", "Hana", "Anak kecil", false),
  yuta: pemeran("yuta", "Yuta", "Anak kecil", false),
  kakek: pemeran("kakek", "Kakek Jiro", "Kakek", false),
  nenek: pemeran("nenek", "Nenek Ume", "Nenek", false),
  pochi: pemeran("pochi", "Pochi", "Anjing", false),
};

export function isPemeranId(value: string): value is PemeranId {
  return PEMERAN_IDS.includes(value as PemeranId);
}
