import { z } from "zod";

const fileSchema = z.string().regex(/^[0-9a-f]{14}$/, "Nama berkas suara tidak valid");

export const questionVoiceSchema = z
  .strictObject({
    /** Soal lalu pilihannya. Hanya ada kalau membacanya tidak membocorkan jawaban. */
    question: fileSchema.optional(),
    /** Pasangan nomor pilihan (-1 untuk soalnya) dan detik mulainya. */
    marks: z.array(z.tuple([z.number().int().min(-1), z.number().min(0)])).min(1).optional(),
    /** Kalimat lengkap dengan jawaban benar, diputar setelah dijawab. */
    sentence: fileSchema.optional(),
    /** Pilihan soal mendengar, dibacakan bernomor. Dipakai try out karena pilihannya tidak dicetak. */
    options: fileSchema.optional(),
    optionMarks: z.array(z.tuple([z.number().int().min(0), z.number().min(0)])).min(1).optional(),
  })
  .refine((voice) => Boolean(voice.question) === Boolean(voice.marks), "Suara soal wajib punya tanda waktu")
  .refine((voice) => Boolean(voice.options) === Boolean(voice.optionMarks), "Suara pilihan wajib punya tanda waktu");

export const voiceFileSchema = z.record(z.string().min(1), questionVoiceSchema);

export type QuestionVoice = z.infer<typeof questionVoiceSchema>;
export type VoiceFile = z.infer<typeof voiceFileSchema>;
