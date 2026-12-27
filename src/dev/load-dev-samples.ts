import { readFileSync } from "node:fs";
import path from "node:path";

import {
  questionSchema,
  stimulusSchema,
  type Question,
  type Stimulus,
} from "@/content/schema";
import {
  chatReplyCardSchema,
  dialogCardSchema,
  orderingCardSchema,
  type DialogCard,
} from "@/content/lesson-schema";
import { storySchema, type LessonStory } from "@/content/story-schema";
import { loadStoryForLesson } from "@/content/story-reader";
import {
  chatReplyActivityFromCard,
  orderingActivityFromCard,
  type ChatReplyActivity,
  type OrderingActivity,
} from "@/lib/light-activities";

export interface DevSamples {
  text: Question;
  sharedStimulus: Stimulus;
  sharedQuestions: Question[];
  sentenceOrdering: Question;
  image: Question;
  audio: Question;
  ordering: OrderingActivity;
  chatReply: ChatReplyActivity;
  dialog: DialogCard;
  stamps: LessonStory[];
}

export function loadDevSamples(): DevSamples {
  const baseDir = path.join(
    process.cwd(),
    "content",
    "fixtures",
    "valid",
    "practice",
    "n5",
  );

  const readJson = (name: string): unknown =>
    JSON.parse(readFileSync(path.join(baseDir, name), "utf8"));

  const readQuestion = (name: string): Question =>
    questionSchema.parse(readJson(name));

  const orderingCard = orderingCardSchema.parse({
    id: "contoh-urutkan",
    type: "urutkan",
    title: "Urutkan perjalanan",
    prompt: "Urutkan empat langkah naik kereta.",
    audioSegments: [{ speaker: "stasiun", script: "でんしゃにのります。", reading: "でんしゃにのります。" }],
    items: [
      { id: "beli-tiket", text: "Beli tiket" },
      { id: "lewat-gerbang", text: "Lewat gerbang tiket" },
      { id: "naik-kereta", text: "Naik kereta" },
      { id: "keluar-stasiun", text: "Keluar di stasiun tujuan" },
    ],
  });
  const chatReplyCard = chatReplyCardSchema.parse({
    id: "contoh-balas-chat",
    type: "balas-chat",
    title: "Balas chat Misaki",
    prompt: "Pilih balasan Raka dalam tiga giliran.",
    audioSegments: [{ speaker: "misaki", script: "はじめまして。", reading: "はじめまして。" }],
    turns: [
      {
        speaker: "misaki",
        text: "はじめまして。ミサキです。",
        translation: "Perkenalkan, saya Misaki.",
        choices: [
          { id: "salam-kenal", text: "はじめまして。ラカです。", translation: "Perkenalkan, saya Raka." },
          { id: "salam-halo", text: "こんにちは。ラカです。", translation: "Halo, saya Raka." },
        ],
      },
      {
        speaker: "misaki",
        text: "お仕事は何ですか。",
        translation: "Apa pekerjaanmu?",
        choices: [
          { id: "pekerja-kantor", text: "会社員です。", translation: "Saya pegawai kantor." },
          { id: "kerja-tokyo", text: "東京で働いています。", translation: "Saya bekerja di Tokyo." },
          { id: "baru-bekerja", text: "仕事を始めたばかりです。", translation: "Saya baru mulai bekerja." },
        ],
      },
      {
        speaker: "misaki",
        text: "また話しましょう。",
        translation: "Mari mengobrol lagi.",
        choices: [
          { id: "sampai-nanti", text: "はい、またお願いします。", translation: "Ya, sampai nanti." },
          { id: "sampai-besok", text: "また明日。", translation: "Sampai besok." },
        ],
      },
    ],
  });
  const dialog = dialogCardSchema.parse({
    id: "contoh-dialog",
    type: "dialog",
    title: "Perkenalan singkat",
    audioSegments: [{ speaker: "raka", script: "はじめまして。", reading: "はじめまして。" }],
    lines: [
      { speaker: "raka", text: "はじめまして。ラカです。", translation: "Perkenalkan, saya Raka." },
      { speaker: "misaki", text: "ミサキです。よろしくお願いします。", translation: "Saya Misaki. Senang berkenalan denganmu." },
    ],
  });
  const story = loadStoryForLesson("n5/baru-sampai/belanja-konbini")!;
  const stampVariants = [
    { motif: "onigiri", label: "コンビニ" },
    { motif: "kartu-nama", label: "名刺" },
    { motif: "koin", label: "えん" },
    { motif: "kereta", label: "でんしゃ" },
    { motif: "jam", label: "じかん" },
  ] as const;

  return {
    text: readQuestion("text.json"),
    sharedStimulus: stimulusSchema.parse(readJson("stimulus-bacaan-1.json")),
    sharedQuestions: [
      readQuestion("bacaan-1.json"),
      readQuestion("bacaan-2.json"),
    ],
    sentenceOrdering: readQuestion("susun-kalimat.json"),
    image: readQuestion("gambar.json"),
    audio: readQuestion("audio.json"),
    ordering: orderingActivityFromCard(orderingCard, "contoh-dev"),
    chatReply: chatReplyActivityFromCard(chatReplyCard),
    dialog,
    stamps: stampVariants.map((stamp) => storySchema.parse({
      ...story,
      id: `contoh-stempel-${stamp.motif}`,
      title: `Contoh stempel ${stamp.motif}`,
      stamp: { ...story.stamp, ...stamp },
    })),
  };
}
