import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { LessonCardBody } from "@/components/LessonCard";
import {
  ChatReplyBoard,
  DialogBubbles,
  OrderingBoard,
  TapSentenceInput,
  WordPairBoard,
} from "@/components/LightActivities";
import { MockResultView } from "@/components/MockResultView";
import { PracticeResultView } from "@/components/PracticeResultView";
import { PracticeSession } from "@/components/PracticeSession";
import { ProfilePage } from "@/components/ProfilePage";
import { HankoStamp, StampBook } from "@/components/StampBook";
import { StoryLineView } from "@/components/StoryLineView";
import type { LessonCard } from "@/content/lesson-schema";
import type { Question, Stimulus } from "@/content/schema";
import type { LessonStory } from "@/content/story-schema";
import { createDefaultGuestState, type GuestState } from "@/lib/guest";
import type { MockResult } from "@/lib/mock/types";

const mocks = vi.hoisted(() => ({
  useAccount: vi.fn(),
  useExamContent: vi.fn(),
  useGuest: vi.fn(),
  useRouter: vi.fn(),
}));

vi.mock("next/navigation", () => ({ useRouter: mocks.useRouter }));
vi.mock("@/components/GuestProvider", () => ({ useGuest: mocks.useGuest }));
vi.mock("@/components/AccountProvider", () => ({ useAccount: mocks.useAccount }));
vi.mock("@/components/ExamContentProvider", async (importOriginal) => ({
  ...await importOriginal<typeof import("@/components/ExamContentProvider")>(),
  useExamContent: mocks.useExamContent,
}));
vi.mock("@/components/SaveStatus", () => ({ SaveStatus: () => null }));

const rawFurigana = /\{[^{}|]*\|[^{}]*\}/;

function renderClean(node: ReactNode): string {
  const html = renderToStaticMarkup(node);
  expect(html).not.toMatch(rawFurigana);
  return html;
}

function asCard(value: unknown): LessonCard {
  return value as LessonCard;
}

function asQuestion(value: unknown): Question {
  return value as Question;
}

function questionFixture(id: string, prompt: string): Question {
  return asQuestion({
    id,
    exam: "n5",
    type: "vocabulary_context",
    timedSection: "bahasa",
    scoringSection: "bahasa",
    order: 1,
    prompt,
    choices: [{ text: "{回答|かいとう}一" }, { text: "{選択|せんたく}二" }],
    answerIndex: 0,
    translation: "Arti {翻訳|ほんやく}",
    explanation: "Penjelasan {理由|りゆう}",
    whyWrong: [{ choiceIndex: 1, reason: "Alasan {文脈|ぶんみゃく}" }],
    evidence: "Contoh dalam soal",
    tags: ["kosakata"],
    difficulty: 1,
    version: 1,
    status: "draft",
    choiceMode: "text",
    audioSegments: [],
  });
}

const story = {
  id: "cerita-contoh",
  lessonId: "n5/dasar/salam",
  title: "{物語|ものがたり}の{約束|やくそく}",
  opening: { speaker: "raka", text: "{朝|あさ}です。" },
  reactions: [{
    id: "reaksi-benar",
    outcome: "correct",
    speaker: "raka",
    text: "{良|よ}かったです。",
  }],
  closing: {
    speaker: "tanaka",
    text: "{終|お}わりの{挨拶|あいさつ}です。",
    translation: "Salam {終了|しゅうりょう}.",
  },
  stamp: {
    id: "stempel-salam",
    shape: "circle",
    motif: "onigiri",
    label: "{合格|ごうかく}",
    inkColor: "#123456",
  },
} as unknown as LessonStory;

beforeEach(() => {
  vi.clearAllMocks();
  mocks.useRouter.mockReturnValue({ push: vi.fn(), replace: vi.fn() });
  mocks.useAccount.mockReturnValue({
    user: null,
    capabilities: { email: false, google: false },
    loading: false,
    syncStatus: "idle",
    logout: vi.fn(),
    accountDeleted: vi.fn(),
  });
  mocks.useExamContent.mockReturnValue({
    exam: "n5",
    content: null,
    loading: true,
    error: null,
    retry: vi.fn(),
  });
});

function mockGuest(state: GuestState, loading = false): void {
  mocks.useGuest.mockReturnValue({
    state,
    loading,
    updateGuest: vi.fn(),
    resetGuest: vi.fn(),
  });
}

describe("aktivitas dengan furigana", () => {
  it("membersihkan susunan dan token TapSentenceInput", () => {
    const html = renderClean(
      <TapSentenceInput
        activity={{
          kind: "tap_sentence",
          id: "susun-contoh",
          sourceQuestionId: "soal-contoh",
          prompt: "Susun kalimat",
          tokens: [
            { id: "token-pagi", choiceIndex: 0, text: "{毎朝|まいあさ}、" },
            { id: "token-sekolah", choiceIndex: 1, text: "{学校|がっこう}へ行く。" },
          ],
          correctOrder: [0, 1],
        }}
        value={[0, 1]}
        disabled={false}
        furigana={true}
        onChange={() => undefined}
      />,
    );
    expect(html).toContain("<ruby>毎朝");
    expect(html).toContain("<ruby>学校");
  });

  it("membersihkan kedua sisi WordPairBoard", () => {
    const html = renderClean(
      <WordPairBoard
        activity={{
          kind: "match_words",
          id: "pasangan-contoh",
          sourceCardId: "kartu-contoh",
          prompt: "Pasangkan kata",
          terms: [
            { pairId: "satu", text: "{漢字|かんじ}" },
            { pairId: "dua", text: "{日本語|にほんご}" },
          ],
          meanings: [
            { pairId: "satu", text: "Tulisan {漢字|かんじ}" },
            { pairId: "dua", text: "Bahasa {日本|にほん}" },
          ],
          pairs: [
            { pairId: "satu", reading: "かんじ" },
            { pairId: "dua", reading: "にほんご" },
          ],
        }}
        furigana={true}
        onComplete={() => undefined}
      />,
    );
    expect(html).toContain("<ruby>漢字");
    expect(html).toContain("<ruby>日本語");
  });

  it("membersihkan kartu, aria-label, dan sr-only OrderingBoard", () => {
    const html = renderClean(
      <OrderingBoard
        activity={{
          kind: "urutkan",
          id: "urutan-contoh",
          sourceCardId: "kartu-contoh",
          prompt: "Urutkan kartu",
          items: [
            { id: "satu", text: "{漢字|かんじ}" },
            { id: "dua", text: "{単語|たんご}" },
            { id: "tiga", text: "{文法|ぶんぽう}" },
            { id: "empat", text: "{会話|かいわ}" },
          ],
          correctOrder: ["satu", "dua", "tiga", "empat"],
        }}
        furigana={true}
        onComplete={() => undefined}
      />,
    );
    const labels = [...html.matchAll(/aria-label="([^"]*)"/g)].map((match) => match[1]!);
    expect(labels.length).toBeGreaterThan(0);
    for (const label of labels) expect(label).not.toMatch(rawFurigana);
    expect(html).toContain('aria-label="Pindahkan 漢字 ke atas"');
    const srOnly = /<p class="sr-only"[^>]*>(.*?)<\/p>/.exec(html)?.[1];
    expect(srOnly).toBeDefined();
    expect(srOnly).not.toMatch(rawFurigana);
    expect(srOnly).toContain("漢字, 単語, 文法, 会話");
    expect(html).toContain("<ruby>会話");
  });

  it("membersihkan teks dan terjemahan DialogBubbles", () => {
    const html = renderClean(
      <DialogBubbles
        lines={[
          {
            speaker: "raka",
            text: "{今日|きょう}は{学校|がっこう}へ行きます。",
            translation: "Hari ini pergi ke {学校|がっこう}.",
          },
          {
            speaker: "tanaka",
            text: "{一緒|いっしょ}に行きましょう。",
            translation: "Pergi {一緒|いっしょ}.",
          },
        ]}
        furigana={true}
      />,
    );
    expect(html).toContain("<ruby>今日");
    expect(html).toContain("<ruby>一緒");
  });

  it("membersihkan pesan dan pilihan ChatReplyBoard", () => {
    const html = renderClean(
      <ChatReplyBoard
        activity={{
          kind: "balas-chat",
          id: "chat-contoh",
          sourceCardId: "kartu-contoh",
          prompt: "Pilih balasan",
          turns: [{
            speaker: "tanaka",
            text: "{名前|なまえ}は何ですか。",
            translation: "Siapa {名前|なまえ}mu?",
            choices: [
              {
                id: "jawab-nama",
                text: "{私|わたし}はラカです。",
                translation: "Saya {Raka|ラカ}.",
              },
              {
                id: "jawab-salam",
                text: "{初|はじ}めまして。",
                translation: "Salam {初対面|しょたいめん}.",
              },
            ],
          }],
        }}
        furigana={true}
        onComplete={() => undefined}
      />,
    );
    expect(html).toContain("<ruby>名前");
    expect(html).toContain("<ruby>私");
    expect(html).toContain("<ruby>初対面");
  });
});

describe("baris cerita dan kartu materi", () => {
  it("membersihkan StoryLineView dan menghilangkan reading saat nonaktif", () => {
    const enabled = renderClean(
      <StoryLineView
        line={{
          speaker: "raka",
          text: "{漢字|かんじ}を{読|よ}みます。",
          translation: "Membaca {漢字|かんじ}.",
        }}
        furigana={true}
      />,
    );
    expect(enabled).toContain("<ruby>漢字");

    const disabled = renderClean(
      <StoryLineView
        line={{ speaker: "raka", text: "{漢字|かんじ}を{読|よ}みます。" }}
        furigana={false}
      />,
    );
    expect(disabled).toContain("漢字を読みます。");
    expect(disabled).not.toContain("かんじ");
    expect(disabled).not.toContain("よ");
    expect(disabled).not.toContain("<rt");
  });

  const cards: Array<{ name: string; card: LessonCard }> = [
    {
      name: "term dan note",
      card: asCard({
        id: "istilah",
        title: "Istilah",
        type: "term",
        audioSegments: [],
        note: "Catatan {漢字|かんじ}.",
        terms: [
          {
            id: "sekolah",
            word: "{学校|がっこう}",
            reading: "がっこう",
            meaning: "Tempat {学習|がくしゅう}",
            example: {
              japanese: "{学校|がっこう}へ{行|い}きます。",
              translation: "Pergi ke {学校|がっこう}.",
            },
            audioSegments: [],
          },
          {
            id: "sensei",
            word: "{先生|せんせい}",
            reading: "せんせい",
            meaning: "Guru {学校|がっこう}",
            example: {
              japanese: "{先生|せんせい}と{話|はな}します。",
              translation: "Berbicara dengan {先生|せんせい}.",
            },
            audioSegments: [],
          },
          {
            id: "gakusei",
            word: "{学生|がくせい}",
            reading: "がくせい",
            meaning: "Murid {学校|がっこう}",
            example: {
              japanese: "{学生|がくせい}が{読|よ}みます。",
              translation: "Murid {読書|どくしょ}.",
            },
            audioSegments: [],
          },
        ],
      }),
    },
    {
      name: "pattern beserta penjelasannya",
      card: asCard({
        id: "pola",
        title: "Pola",
        type: "pattern",
        conceptId: "pola-ada",
        audioSegments: [],
        pattern: "{場所|ばしょ}に{物|もの}があります。",
        form: "Bentuk {存在|そんざい}.",
        whenToUse: "Dipakai saat {説明|せつめい}.",
        examples: [
          {
            japanese: "{部屋|へや}に{机|つくえ}があります。",
            translation: "Ada meja di {部屋|へや}.",
          },
          {
            japanese: "{公園|こうえん}に{木|き}があります。",
            translation: "Ada pohon di {公園|こうえん}.",
          },
        ],
        indonesianDifference: "Perbedaan {語順|ごじゅん} dengan Indonesia.",
      }),
    },
    {
      name: "mistake beserta reason dan context",
      card: asCard({
        id: "kesalahan",
        title: "Kesalahan",
        type: "mistake",
        audioSegments: [],
        mistakes: [{
          conceptIds: ["pola-ada"],
          context: "Konteks {会話|かいわ}.",
          wrong: "{私|わたし}が{学校|がっこう}があります。",
          reason: "Alasan {助詞|じょし} yang tepat.",
          correction: "{私|わたし}は{学校|がっこう}にいます。",
        }],
      }),
    },
    {
      name: "check prompt dan pilihan",
      card: asCard({
        id: "cek",
        title: "Cek",
        type: "check",
        audioSegments: [],
        prompt: "Pilih {答|こた}え yang tepat.",
        choices: ["{学校|がっこう}です。", "{先生|せんせい}です。"],
        answerIndex: 0,
        explanation: "Penjelasan {回答|かいとう}.",
        scored: false,
      }),
    },
    {
      name: "recap",
      card: asCard({
        id: "ringkas",
        title: "Ringkasan",
        type: "recap",
        audioSegments: [],
        points: [
          "Ingat {漢字|かんじ}.",
          "Pelajari {文法|ぶんぽう}.",
          "Coba {会話|かいわ}.",
        ],
      }),
    },
    {
      name: "urutkan",
      card: asCard({
        id: "urut",
        title: "Urutkan",
        type: "urutkan",
        audioSegments: [],
        prompt: "Urutkan {単語|たんご}.",
        items: [
          { id: "pagi", text: "{毎朝|まいあさ}" },
          { id: "saya", text: "{私|わたし}は" },
          { id: "sekolah", text: "{学校|がっこう}へ" },
          { id: "pergi", text: "{行|い}きます。" },
        ],
      }),
    },
    {
      name: "dialog",
      card: asCard({
        id: "dialog",
        title: "Dialog",
        type: "dialog",
        audioSegments: [],
        lines: [
          {
            speaker: "raka",
            text: "{駅|えき}はどこですか。",
            translation: "Di mana {駅|えき}?",
          },
          {
            speaker: "tanaka",
            text: "{隣|となり}の{建物|たてもの}です。",
            translation: "Gedung di {隣|となり}.",
          },
        ],
      }),
    },
  ];

  it.each(cards)("membersihkan LessonCardBody: $name", ({ card }) => {
    const html = renderClean(<LessonCardBody card={card} furigana={true} />);
    expect(html).toContain("<ruby>");
  });
});

describe("latihan dan hasil", () => {
  it("membersihkan stimulus, soal, pilihan, dan pembahasan PracticeSession", () => {
    const question = asQuestion({
      ...questionFixture("soal-aktif", "{問題|もんだい}を{読|よ}んでください。"),
      stimulusId: "stimulus-aktif",
    });
    const stimulus = {
      kind: "stimulus",
      id: "stimulus-aktif",
      exam: "n5",
      title: "{本|ほん}の{題名|だいめい}",
      text: "{内容|ないよう}を{確認|かくにん}します。",
      translation: "Arti stimulus",
      version: 1,
      status: "draft",
    } as Stimulus;
    const state = createDefaultGuestState();
    state.settings = { furigana: true, theme: "light", world: "langit", story: true, sound: true, autoRead: false };
    state.activeSession = {
      id: "sesi-aktif",
      seed: "benih-contoh",
      exam: "n5",
      questionIds: [question.id],
      currentIndex: 0,
      answers: { [question.id]: { choiceIndex: 1, correct: false } },
      startedAt: "2026-01-01T00:00:00.000Z",
      firstPractice: false,
    };
    mockGuest(state);
    mocks.useExamContent.mockReturnValue({
      exam: "n5",
      content: { exam: "n5", questions: [question], stimuli: [stimulus], lessons: [], stories: [], voices: {} },
      loading: false,
      error: null,
      retry: vi.fn(),
    });

    const html = renderClean(
      <PracticeSession />,
    );
    for (const reading of ["ほん", "もんだい", "かいとう", "りゆう", "ほんやく", "ぶんみゃく"]) {
      expect(html).toContain(reading);
    }
    expect(html).toContain("<ruby>本");
    expect(html).toContain("<ruby>問題");
    expect(html).toContain("<ruby>回答");
    expect(html).toContain("<ruby>理由");
    expect(html).toContain("<ruby>翻訳");
    expect(html).toContain("<ruby>文脈");
  });

  it("membersihkan label konsep, closing, dan judul PracticeResultView", () => {
    const html = renderClean(
      <PracticeResultView
        result={{
          id: "hasil-contoh",
          exam: "n5",
          total: 2,
          correct: 1,
          completedAt: "2026-01-02T00:00:00.000Z",
          firstPractice: false,
        }}
        resultDetails={{ mode: "level", lessonId: story.lessonId, questionIds: ["soal-aktif"] }}
        resultWrongTypes={["Konsep {助詞|じょし}"]}
        stories={[story]}
        furigana={true}
        storyEnabled={true}
        earnedAt="2026-01-02T00:00:00.000Z"
        onPracticeAgain={() => undefined}
        onBack={() => undefined}
      />,
    );
    expect(html).toContain("<ruby>助詞");
    expect(html).toContain("<ruby>挨拶");
    expect(html).toContain("<ruby>物語");
    expect(html).toContain('aria-label="Stempel 合格"');
  });

  it("membersihkan seluruh pembahasan MockResultView", () => {
    const result = {
      correct: 0,
      total: 1,
      percentage: 0,
      scoringSections: [{ id: "nilai", label: "Nilai {読解|どっかい}", correct: 0, total: 1, percentage: 0 }],
      timedSections: [{ id: "blok", label: "Blok {文法|ぶんぽう}", correct: 0, total: 1, percentage: 0 }],
      focusAreas: ["Fokus {語彙|ごい}"],
      reviews: [{
        question: {
          id: "soal-simulasi",
          questionIndex: 0,
          type: "vocabulary_context",
          timedSection: "bahasa",
          scoringSection: "bahasa",
          order: 1,
          prompt: "{設問|せつもん}を{読|よ}む。",
          choices: [{ text: "{正解|せいかい}" }, { text: "{誤答|ごとう}" }],
          audio: null,
        },
        selectedIndex: 1,
        correctIndex: 0,
        correct: false,
        translation: "Arti {全文|ぜんぶん}",
        explanation: "Penjelasan {根拠|こんきょ}",
        whyWrong: [{ choiceIndex: 1, reason: "Alasan {選択|せんたく}" }],
        transcript: [{
          speaker: "raka",
          reading: "にほんご",
          script: "{日本語|にほんご}を{話|はな}します。",
        }],
      }],
      submittedAt: 1,
      automatic: false,
    } as MockResult;

    const html = renderClean(
      <MockResultView exam="n5" result={result} furigana={true} onDone={() => undefined} />,
    );
    for (const base of ["読解", "文法", "設問", "正解", "誤答", "全文", "根拠", "選択", "日本語"]) {
      expect(html).toContain(`<ruby>${base}`);
    }
  });
});

describe("stempel dan profil", () => {
  it("tetap menampilkan akun dan pengaturan saat paket soal gagal dimuat", () => {
    const state = createDefaultGuestState();
    mockGuest(state);
    mocks.useAccount.mockReturnValue({
      user: { id: "akun-contoh", email: "pengguna@example.test", emailVerified: true, createdAt: "2026-01-01T00:00:00.000Z" },
      capabilities: { email: true, google: false },
      loading: false,
      syncStatus: "saved",
      logout: vi.fn(),
      accountDeleted: vi.fn(),
    });
    mocks.useExamContent.mockReturnValue({
      exam: "n5",
      content: null,
      loading: false,
      error: "Soal belum bisa dimuat. Cek internetmu, lalu coba lagi.",
      retry: vi.fn(),
    });

    const html = renderToStaticMarkup(<ProfilePage />);

    expect(html).toContain("Akun dan penyimpanan");
    expect(html).toContain("Unduh datamu");
    expect(html).toContain("Keluar dari semua perangkat");
    expect(html).toContain("Hapus akun");
    expect(html).toContain("Target harian");
    expect(html).toContain("Tampilan");
    expect(html).toContain("Hapus data di perangkat");
    expect(html.match(/Soal belum bisa dimuat\. Cek internetmu, lalu coba lagi\./g)).toHaveLength(3);
    expect(html).not.toContain("Belum ada soal yang perlu diulang");
    expect(html).not.toContain("Belum ada soal tersimpan");
  });

  it("membersihkan judul StampBook serta label dan aria-label HankoStamp", () => {
    const book = renderClean(
      <StampBook story={story} earnedAt="2026-01-02T00:00:00.000Z" furigana={true} />,
    );
    expect(book).toContain("<ruby>物語");
    expect(book).toContain('aria-label="Stempel 合格"');
    expect(book).not.toContain("ごうかく");

    const stamp = renderClean(<HankoStamp story={story} />);
    expect(stamp).toContain('aria-label="Stempel 合格"');
    expect(stamp).toContain('lang="ja"');
    expect(stamp).toContain(">合格</text>");
    expect(stamp).not.toContain("ごうかく");
  });

  it("membersihkan judul earned story dan prompt ulangan/simpanan ProfilePage", () => {
    const reviewQuestion = questionFixture("soal-ulangan", "{復習|ふくしゅう}の{問題|もんだい}");
    const savedQuestion = questionFixture("soal-simpanan", "{保存|ほぞん}した{問題|もんだい}");
    const state = createDefaultGuestState();
    state.settings = { furigana: true, theme: "light", world: "langit", story: true, sound: true, autoRead: false };
    state.stamps[story.lessonId] = {
      id: story.stamp.id,
      lessonId: story.lessonId,
      earnedAt: "2026-01-02T00:00:00.000Z",
    };
    state.reviews[reviewQuestion.id] = {
      stage: 0,
      dueDate: "2026-01-03",
      lastResult: "wrong",
      correctCount: 0,
      wrongCount: 1,
      lastReviewedAt: "2026-01-01T00:00:00.000Z",
    };
    state.savedQuestions = [savedQuestion.id];
    mockGuest(state);

    mocks.useExamContent.mockReturnValue({
      exam: "n5",
      content: { exam: "n5", questions: [reviewQuestion, savedQuestion], stimuli: [], lessons: [], stories: [story], voices: {} },
      loading: false,
      error: null,
      retry: vi.fn(),
    });

    const html = renderClean(
      <ProfilePage />,
    );
    expect(html).toContain("<ruby>物語");
    expect(html).toContain("<ruby>復習");
    expect(html).toContain("<ruby>保存");
    expect(html).toContain('aria-label="Stempel 合格"');
  });
});
