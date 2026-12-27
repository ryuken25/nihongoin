import { describe, expect, it } from "vitest";

import { PEMERAN_IDS } from "@/config/pemeran";
import { STAMP_MOTIFS, storySchema } from "@/content/story-schema";

const labels = {
  onigiri: "コンビニ",
  "kartu-nama": "名刺",
  koin: "えん",
  kereta: "でんしゃ",
  jam: "じかん",
} as const;

const story = {
  id: "cerita-contoh",
  lessonId: "n5/baru-sampai/kenalan",
  title: "Cerita contoh",
  opening: { speaker: "narator", text: "Pembuka." },
  reactions: [{
    id: "reaksi-contoh",
    questionIds: ["soal-contoh"],
    outcome: "correct",
    speaker: "raka",
    text: "Reaksi.",
  }],
  closing: { speaker: "narator", text: "Penutup." },
  stamp: {
    id: "stempel-contoh",
    shape: "circle",
    motif: "onigiri",
    label: "コンビニ",
    inkColor: "#B5443C",
  },
};

describe("skema cerita lintas level", () => {
  it("menerima seluruh pemeran dan kelima motif stempel", () => {
    for (const speaker of PEMERAN_IDS) {
      expect(storySchema.safeParse({
        ...story,
        opening: { speaker, text: "Halo." },
      }).success, speaker).toBe(true);
    }
    for (const motif of STAMP_MOTIFS) {
      expect(storySchema.safeParse({
        ...story,
        stamp: { ...story.stamp, motif, label: labels[motif] },
      }).success, motif).toBe(true);
    }
  });

  it("menolak label non-Jepang dan questionIds kosong atau ganda", () => {
    expect(storySchema.safeParse({
      ...story,
      stamp: { ...story.stamp, label: "konbini" },
    }).success).toBe(false);
    expect(storySchema.safeParse({
      ...story,
      reactions: [{ ...story.reactions[0], questionIds: [] }],
    }).success).toBe(false);
    expect(storySchema.safeParse({
      ...story,
      reactions: [{ ...story.reactions[0], questionIds: ["soal-contoh", "soal-contoh"] }],
    }).success).toBe(false);
  });
});
