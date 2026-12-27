/** Rekaman suara soal ada di R2 dan diteruskan lewat rewrites di next.config.ts. Nama berkas memakai sidik isi, jadi aman di-cache selamanya. */
export const QUESTION_VOICE_BASE = "/suara-soal/v1";

export function questionVoiceUrl(file: string): string {
  return `${QUESTION_VOICE_BASE}/${file}.mp3`;
}
