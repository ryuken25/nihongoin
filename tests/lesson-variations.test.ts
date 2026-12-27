import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

import {
  chatReplyCardSchema,
  dialogCardSchema,
  lessonLevelSchema,
  orderingCardSchema,
} from "@/content/lesson-schema";
import { lessonContentPath, listLessonChapters, loadLessonLevel } from "@/content/lesson-reader";
import { lessonConceptNames } from "@/lib/lesson-concepts";
import { buildLightweightActivities } from "@/lib/light-activities";

const lesson = loadLessonLevel("n5", "baru-sampai", "belanja-konbini")!;
const audio = { speaker: "raka", script: "はい。", reading: "はい。" };
const orderData = {
  id: "urutan-kecil",
  type: "urutkan",
  title: "Urutan kecil",
  prompt: "Urutkan empat kartu.",
  audioSegments: [audio],
  items: [
    { id: "satu", text: "Satu" },
    { id: "dua", text: "Dua" },
    { id: "tiga", text: "Tiga" },
    { id: "empat", text: "Empat" },
  ],
};
const chatData = {
  id: "chat-kecil",
  type: "balas-chat",
  title: "Chat kecil",
  prompt: "Balas tiga pesan.",
  audioSegments: [audio],
  turns: [0, 1, 2].map((turn) => ({
    speaker: "misaki",
    text: `Pesan ${turn + 1}`,
    choices: Array.from({ length: turn === 1 ? 3 : 2 }, (_, choice) => ({
      id: `balas-${turn + 1}-${choice + 1}`,
      text: `Balasan ${choice + 1}`,
    })),
  })),
};
const dialogData = {
  id: "dialog-kecil",
  type: "dialog",
  title: "Dialog kecil",
  audioSegments: [audio],
  lines: [
    { speaker: "misaki", text: "Halo." },
    { speaker: "raka", text: "Halo juga." },
  ],
};
const ordering = orderingCardSchema.parse(orderData);
const chat = chatReplyCardSchema.parse(chatData);
const dialog = dialogCardSchema.parse(dialogData);
const variedLesson = lessonLevelSchema.parse({
  ...lesson,
  cards: [ordering, chat, dialog, lesson.cards[1], lesson.cards[5]],
});

describe("variasi kartu materi", () => {
  it("membaca urutkan, balas-chat, dan dialog lalu memilihnya dari susunan kartu", () => {
    expect(variedLesson.cards.map((card) => card.type)).toEqual([
      "urutkan", "balas-chat", "dialog", "pattern", "recap",
    ]);
    const activities = buildLightweightActivities(variedLesson, [], "contoh");
    expect(activities.interludes.map((activity) => activity.kind)).toEqual(["urutkan", "balas-chat"]);
    expect(activities.orderings[0]?.items).toHaveLength(4);
    expect(activities.orderings[0]?.correctOrder).toEqual(["satu", "dua", "tiga", "empat"]);
    expect(activities.orderings[0]?.items.map((item) => item.id)).not.toEqual(activities.orderings[0]?.correctOrder);
    expect(activities.chatReplies[0]?.turns).toHaveLength(3);
    expect(activities.chatReplies[0]?.turns.map((turn) => turn.choices.length)).toEqual([2, 3, 2]);

    const chatFirst = lessonLevelSchema.parse({
      ...variedLesson,
      cards: [chat, ordering, dialog, lesson.cards[1], lesson.cards[5]],
    });
    expect(buildLightweightActivities(chatFirst, [], "contoh").interludes[0]?.kind).toBe("balas-chat");
  });

  it("menjaga jumlah kartu, giliran chat, dan pergantian penutur", () => {
    expect(orderingCardSchema.safeParse({ ...orderData, items: orderData.items.slice(0, 3) }).success).toBe(false);
    expect(chatReplyCardSchema.safeParse({ ...chatData, turns: chatData.turns.slice(0, 2) }).success).toBe(false);
    expect(dialogCardSchema.safeParse({
      ...dialogData,
      lines: [{ speaker: "misaki", text: "Satu." }, { speaker: "misaki", text: "Dua." }],
    }).success).toBe(false);
  });

  it("mengambil nama konsep dari berkas level", () => {
    const renamed = lessonLevelSchema.parse({
      ...lesson,
      conceptNames: { "fukuro-response": "jawab kantong" },
    });
    const names = lessonConceptNames(renamed);
    expect(names["fukuro-response"]).toBe("jawab kantong");
    expect(names.irimasu).toBeUndefined();
    expect(names.kore).toBe("これ");
  });

  it("mengambil judul daftar Belajar dari berkas level", () => {
    const root = mkdtempSync(path.join(process.cwd(), ".tmp-daftar-level-"));
    try {
      const file = lessonContentPath("n5", "baru-sampai", "belanja-konbini", root);
      mkdirSync(path.dirname(file), { recursive: true });
      writeFileSync(file, JSON.stringify({ ...lesson, title: "Judul dari berkas" }));
      const chapters = listLessonChapters("n5", root);
      expect(chapters[0]?.levels.find((level) => level.id === "belanja-konbini")?.title).toBe("Judul dari berkas");
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});
