/** Rekaman suara soal ada di R2, bukan di repo. Nama berkas memakai sidik isi, jadi aman di-cache selamanya. */
export const QUESTION_VOICE_BASE = "https://pub-5920f2b4244545b48682de606814731d.r2.dev/suara-soal/v1";

export function questionVoiceUrl(file: string): string {
  return `${QUESTION_VOICE_BASE}/${file}.mp3`;
}
