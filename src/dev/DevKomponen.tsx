"use client";

import { Check, Info, Volume2, X } from "lucide-react";
import Image from "next/image";
import { useCallback, useEffect, useState, type ReactNode } from "react";

import { AnswerChoice } from "@/components/AnswerChoice";
import { BottomPanel } from "@/components/BottomPanel";
import { Button } from "@/components/Button";
import { Furigana } from "@/components/Furigana";
import { ChatReplyBoard, DialogBubbles, OrderingBoard } from "@/components/LightActivities";
import { ProgressBar } from "@/components/ProgressBar";
import { SpeakerPortrait } from "@/components/SpeakerPortrait";
import { HankoStamp } from "@/components/StampBook";
import {
  EXAM_INFO,
  QUESTION_TYPE_META,
  type QuestionType,
} from "@/config/exams";
import type { Choice, Question } from "@/content/schema";
import { PEMERAN } from "@/config/pemeran";
import type { DevSamples } from "@/dev/load-dev-samples";
import { stripFurigana } from "@/lib/furigana";

interface DevKomponenProps {
  samples: DevSamples;
}

function Section({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <section className="min-w-0 border-t border-line pt-6">
      <h2 className="font-display text-xl font-bold text-ink">{title}</h2>
      {description ? (
        <p className="mt-1 break-words text-sm text-ink/70">{description}</p>
      ) : null}
      <div className="mt-4 min-w-0">{children}</div>
    </section>
  );
}

function TypeBadge({ type }: { type: QuestionType }) {
  return (
    <span className="inline-flex max-w-full items-center rounded-full border border-line bg-paper px-2.5 py-1 text-xs font-medium text-ink/80">
      <span className="break-words">{QUESTION_TYPE_META[type].label}</span>
    </span>
  );
}

function ChoiceContent({
  choice,
  question,
  furiganaOn,
}: {
  choice: Choice;
  question: Question;
  furiganaOn: boolean;
}) {
  if (question.choiceMode === "image" && choice.imageSrc) {
    return (
      <span className="flex flex-col gap-2">
        <Image
          src={choice.imageSrc}
          alt={stripFurigana(choice.imageAlt ?? "")}
          width={160}
          height={120}
          unoptimized
          className="h-auto w-32 max-w-full rounded-[10px] border border-line"
        />
        {choice.text ? (
          <Furigana text={choice.text} enabled={furiganaOn} />
        ) : null}
      </span>
    );
  }

  if (choice.text) {
    return <Furigana text={choice.text} enabled={furiganaOn} />;
  }

  if (choice.imageSrc) {
    return (
      <span className="flex flex-col gap-2">
        <Image
          src={choice.imageSrc}
          alt={stripFurigana(choice.imageAlt ?? "")}
          width={160}
          height={120}
          unoptimized
          className="h-auto w-32 max-w-full rounded-[10px] border border-line"
        />
      </span>
    );
  }

  return <span className="text-ink/70">Pilihan audio</span>;
}

function AudioPlayer({ question, furiganaOn }: { question: Question; furiganaOn: boolean }) {
  if (question.audioSegments.length === 0) {
    return null;
  }

  const audioSrc = question.audioSegments.find(
    (segment) => segment.audioSrc,
  )?.audioSrc;

  return (
    <div className="flex min-w-0 flex-col gap-2">
      {audioSrc ? (
        <audio
          controls
          preload="none"
          src={audioSrc}
          className="w-full max-w-md"
        >
          Browser kamu tidak bisa memutar audio.
        </audio>
      ) : null}
      <div className="flex min-w-0 flex-col gap-2">
        {question.audioSegments.map((segment, index) => (
          <div
            key={index}
            className="flex min-w-0 flex-col gap-1 border-l-2 border-line pl-3"
          >
            <span className="inline-flex items-center gap-2 text-xs font-medium text-ink/70">
              <SpeakerPortrait id={segment.speaker} />
              <Volume2 aria-hidden size={14} />
              <span>{PEMERAN[segment.speaker].name}</span>
            </span>
            <Furigana
              text={segment.script}
              enabled={furiganaOn}
              className="text-sm text-ink/80"
            />
          </div>
        ))}
      </div>
    </div>
  );
}

function QuestionExample({
  question,
  label,
  furiganaOn,
}: {
  question: Question;
  label: string;
  furiganaOn: boolean;
}) {
  return (
    <div className="min-w-0 border-t border-line pt-4">
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        <span className="font-display text-sm font-bold text-ink">{label}</span>
        <TypeBadge type={question.type} />
        <span className="text-xs text-ink/60">
          {EXAM_INFO[question.exam].name}
        </span>
      </div>

      <div className="mt-3 flex min-w-0 flex-col gap-3">
        <p className="break-words text-base text-ink">
          <Furigana text={question.prompt} enabled={furiganaOn} />
        </p>

        {question.type === "sentence_ordering" ? (
          <p className="break-words text-sm text-ink/70">
            Bintang ★ ada di posisi {question.starPosition}.
          </p>
        ) : null}

        <AudioPlayer question={question} furiganaOn={furiganaOn} />

        <div className="flex min-w-0 flex-col gap-2">
          {question.choices.map((choice, index) => (
            <AnswerChoice key={index} marker={String(index + 1)}>
              <ChoiceContent
                choice={choice}
                question={question}
                furiganaOn={furiganaOn}
              />
            </AnswerChoice>
          ))}
        </div>

        {question.stimulusId ? (
          <p className="break-words text-xs text-ink/60">
            Soal ini memakai stimulusId {question.stimulusId} bersama soal lain.
          </p>
        ) : null}
      </div>
    </div>
  );
}

export function DevKomponen({ samples }: DevKomponenProps) {
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [furiganaOn, setFuriganaOn] = useState(true);
  const [selectedChoice, setSelectedChoice] = useState<number | null>(1);
  const [panelOpen, setPanelOpen] = useState(false);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    return () => {
      delete document.documentElement.dataset.theme;
    };
  }, [theme]);

  const closePanel = useCallback(() => setPanelOpen(false), []);

  const feedback = (
    <div className="flex min-w-0 flex-col gap-3">
      <p className="flex items-start gap-2 break-words text-base font-medium text-wrong">
        <X aria-hidden size={20} className="mt-0.5 shrink-0" />
        <span>
          Belum tepat. Yang benar{" "}
          <Furigana
            text={samples.text.choices[samples.text.answerIndex]?.text ?? ""}
            enabled={furiganaOn}
          />
          .
        </span>
      </p>
      <p className="break-words text-sm text-ink/80"><Furigana text={samples.text.translation} enabled={furiganaOn} /></p>
      <p className="break-words text-sm text-ink/80"><Furigana text={samples.text.explanation} enabled={furiganaOn} /></p>
      <details className="min-w-0 border-t border-line pt-3">
        <summary className="cursor-pointer break-words text-sm font-medium text-action">
          Kenapa pilihan lain salah
        </summary>
        <ul className="mt-2 flex min-w-0 flex-col gap-2">
          {samples.text.whyWrong.map((entry) => {
            const choice = samples.text.choices[entry.choiceIndex];
            return (
              <li
                key={entry.choiceIndex}
                className="break-words text-sm text-ink/80"
              >
                <span className="font-medium text-ink">
                  {entry.choiceIndex + 1}.{" "}
                  <Furigana
                    text={choice?.text ?? ""}
                    enabled={furiganaOn}
                  />
                </span>{" "}
                <Furigana text={entry.reason} enabled={furiganaOn} />
              </li>
            );
          })}
        </ul>
      </details>
    </div>
  );

  return (
    <div className="mx-auto flex w-full max-w-3xl min-w-0 flex-col gap-6 px-4 py-8">
      <header className="flex min-w-0 flex-col gap-3">
        <p className="inline-flex items-center gap-2 text-sm text-ink/70">
          <Info aria-hidden size={16} />
          Halaman development, tidak tampil di production.
        </p>
        <h1 className="font-display text-3xl font-bold text-ink">
          Komponen dan contoh soal
        </h1>
        <p className="break-words text-base text-ink/80">
          Semua warna memakai token CSS. Coba ganti tema untuk melihat token
          gelap.
        </p>
        <div className="flex flex-wrap gap-2">
          <Button
            variant={theme === "light" ? "primary" : "secondary"}
            size="md"
            onClick={() => setTheme("light")}
          >
            Tema terang
          </Button>
          <Button
            variant={theme === "dark" ? "primary" : "secondary"}
            size="md"
            onClick={() => setTheme("dark")}
          >
            Tema gelap
          </Button>
        </div>
      </header>

      <Section title="Tombol" description="Ukuran sentuh minimal 44px.">
        <div className="flex flex-wrap gap-2">
          <Button>Mulai belajar</Button>
          <Button variant="secondary">Nanti dulu</Button>
          <Button variant="ghost">Lewati</Button>
          <Button size="lg">Lanjut</Button>
          <Button disabled>Nonaktif</Button>
        </div>
      </Section>

      <Section
        title="Pilihan jawaban"
        description="Bulatan jawaban terisi seperti pensil saat dipilih. Ikon dan kata selalu menemani warna benar atau salah."
      >
        <div className="flex min-w-0 flex-col gap-2">
          {samples.text.choices.map((choice, index) => (
            <AnswerChoice
              key={index}
              marker={String(index + 1)}
              selected={selectedChoice === index}
              onSelect={() => setSelectedChoice(index)}
            >
              <Furigana
                text={choice.text ?? ""}
                enabled={furiganaOn}
              />
            </AnswerChoice>
          ))}
        </div>
        <div className="mt-4 flex min-w-0 flex-col gap-2">
          <p className="text-sm text-ink/70">Tampilan setelah dicek</p>
          <AnswerChoice marker="1" status="correct">
            <Furigana
              text={samples.text.choices[0]?.text ?? ""}
              enabled={furiganaOn}
            />
          </AnswerChoice>
          <AnswerChoice marker="2" status="wrong">
            <Furigana
              text={samples.text.choices[1]?.text ?? ""}
              enabled={furiganaOn}
            />
          </AnswerChoice>
        </div>
        <div className="mt-4">
          <Button onClick={() => setPanelOpen(true)}>Cek jawaban</Button>
        </div>
      </Section>

      <Section title="Bar progres" description="Dipakai di atas soal.">
        <div className="flex min-w-0 flex-col gap-4">
          <ProgressBar value={5} max={12} label="Soal 5 dari 12" />
          <ProgressBar value={100} max={100} ariaLabel="Progres selesai" />
        </div>
      </Section>

      <Section title="Urutkan" description="Empat kartu bisa digeser dengan tombol naik dan turun. Tidak masuk nilai.">
        <OrderingBoard activity={samples.ordering} furigana={furiganaOn} onComplete={() => undefined} />
      </Section>

      <Section title="Balas chat" description="Tiga giliran dengan dua atau tiga pilihan balasan. Tidak ada jawaban yang dinilai.">
        <ChatReplyBoard activity={samples.chatReply} furigana={furiganaOn} onComplete={() => undefined} />
      </Section>

      <Section title="Dialog dan stempel" description="Dialog memakai foto tokoh. Semua motif stempel terlihat pada ukuran 64px dan mengikuti tema.">
        <DialogBubbles lines={samples.dialog.lines} furigana={furiganaOn} />
        <div className="mt-5 flex flex-wrap gap-4">
          {samples.stamps.map((story) => (
            <div key={story.stamp.motif} className="flex w-24 flex-col items-center gap-2 text-center">
              <HankoStamp story={story} className="h-16 w-16" />
              <span className="text-xs text-ink/70">{story.stamp.motif}</span>
            </div>
          ))}
        </div>
      </Section>

      <Section
        title="Panel bawah"
        description="Panel pembahasan di bawah layar. Fokus keyboard pindah ke panel saat dibuka."
      >
        <div className="flex min-w-0 flex-col gap-3">
          <BottomPanel open inline title="Pembahasan">
            {feedback}
          </BottomPanel>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={() => setPanelOpen(true)}>
              Buka panel bawah
            </Button>
          </div>
        </div>
      </Section>

      <Section
        title="Furigana"
        description="Teks Jepang memakai tag ruby dan bisa dimatikan. Input berisi HTML ditampilkan sebagai teks biasa."
      >
        <div className="flex min-w-0 flex-col gap-3">
          <p className="break-words text-lg text-ink">
            <Furigana
              text="{毎朝|まいあさ}、{学校|がっこう}へ{行|い}きます。"
              enabled={furiganaOn}
            />
          </p>
          <p className="break-words text-base text-ink">
            <Furigana
              text={'<script>alert("aman")</script> <b>tebal</b> {漢字|かんじ}'}
              enabled={furiganaOn}
            />
          </p>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="secondary"
              onClick={() => setFuriganaOn((value) => !value)}
            >
              {furiganaOn ? "Matikan furigana" : "Nyalakan furigana"}
            </Button>
          </div>
        </div>
      </Section>

      <Section
        title="Format soal"
        description="Satu contoh untuk tiap format. Semua berarti soal latihan."
      >
        <div className="flex min-w-0 flex-col gap-4">
          <QuestionExample
            question={samples.text}
            label="Teks"
            furiganaOn={furiganaOn}
          />

          <div className="flex min-w-0 flex-col gap-4 border-l-2 border-line pl-4">
            <div className="flex min-w-0 flex-wrap items-center gap-2">
              <span className="font-display text-sm font-bold text-ink">
                Bacaan bersama
              </span>
              <TypeBadge type={samples.sharedQuestions[0]!.type} />
              <span className="text-xs text-ink/60">
                {EXAM_INFO[samples.sharedStimulus.exam].name}
              </span>
            </div>
            <div className="min-w-0 border-l-2 border-line pl-3">
              {samples.sharedStimulus.title ? (
                <p className="font-display text-sm font-bold text-ink">
                  <Furigana text={samples.sharedStimulus.title} enabled={furiganaOn} />
                </p>
              ) : null}
              <p className="mt-1 break-words text-base text-ink">
                <Furigana
                  text={samples.sharedStimulus.text}
                  enabled={furiganaOn}
                />
              </p>
              <p className="mt-2 break-words text-sm text-ink/70">
                <Furigana text={samples.sharedStimulus.translation} enabled={furiganaOn} />
              </p>
            </div>
            <div className="flex min-w-0 flex-col gap-3">
              {samples.sharedQuestions.map((question, index) => (
                <div
                  key={question.id}
                  className="flex min-w-0 flex-col gap-2 border-t border-line pt-3"
                >
                  <p className="break-words text-base text-ink">
                    <span className="font-medium">{index + 1}. </span>
                    <Furigana text={question.prompt} enabled={furiganaOn} />
                  </p>
                  <div className="flex min-w-0 flex-col gap-2">
                    {question.choices.map((choice, choiceIndex) => (
                      <AnswerChoice
                        key={choiceIndex}
                        marker={String(choiceIndex + 1)}
                      >
                        <Furigana
                          text={choice.text ?? ""}
                          enabled={furiganaOn}
                        />
                      </AnswerChoice>
                    ))}
                  </div>
                </div>
              ))}
              <p className="break-words text-xs text-ink/60">
                Dua soal ini memakai stimulusId yang sama.
              </p>
            </div>
          </div>

          <QuestionExample
            question={samples.sentenceOrdering}
            label="Susun kalimat"
            furiganaOn={furiganaOn}
          />
          <QuestionExample
            question={samples.image}
            label="Gambar"
            furiganaOn={furiganaOn}
          />
          <QuestionExample
            question={samples.audio}
            label="Audio"
            furiganaOn={furiganaOn}
          />
        </div>
      </Section>

      <Section title="Keadaan benar dan salah">
        <div className="flex min-w-0 flex-col gap-2">
          <p className="flex items-center gap-2 break-words text-base font-medium text-correct">
            <Check aria-hidden size={18} />
            Benar. Mantap, jawabanmu cocok.
          </p>
          <p className="flex items-center gap-2 break-words text-base font-medium text-wrong">
            <X aria-hidden size={18} />
            Belum tepat. Yang benar みず。
          </p>
        </div>
      </Section>

      <BottomPanel open={panelOpen} onClose={closePanel} title="Pembahasan">
        {feedback}
      </BottomPanel>
    </div>
  );
}
