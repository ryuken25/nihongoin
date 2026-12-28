"use client";

import { useState } from "react";

import { AnswerChoice } from "@/components/AnswerChoice";
import { Button } from "@/components/Button";
import { Furigana } from "@/components/Furigana";
import { ChatReplyBoard, DialogPlayer, OrderingBoard } from "@/components/LightActivities";
import { PracticeAudio, WordAudio } from "@/components/PracticeAudio";
import { StationSign } from "@/components/StationSign";
import { StoryLineView } from "@/components/StoryLineView";
import { WritingButton } from "@/components/WritingSheet";
import type { LessonCard as LessonCardData } from "@/content/lesson-schema";
import { chatReplyActivityFromCard, orderingActivityFromCard } from "@/lib/light-activities";
import { stripFurigana } from "@/lib/furigana";

function Japanese({ text, furigana }: { text: string; furigana: boolean }) {
  return <span lang="ja" className="break-words"><Furigana text={text} enabled={furigana} /></span>;
}

/** Tanda koreksi guru di Jepang. Lingkaran untuk yang benar, silang untuk yang salah. */
function Mark({ right }: { right: boolean }) {
  return (
    <svg aria-hidden viewBox="0 0 36 36" className={`h-7 w-7 shrink-0 ${right ? "text-correct" : "text-wrong"}`} fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round">
      {right ? <path d="M18 5C9 5 4 11 4 18s6 13 14 13c9 0 14-6 14-14C32 10 27 4 18 4" /> : <path d="m7 7 22 22M29 7 7 29" />}
    </svg>
  );
}

function Example({ japanese, translation, furigana }: { japanese: string; translation: string; furigana: boolean }) {
  return (
    <div>
      <p className="text-lg font-medium"><Japanese text={japanese} furigana={furigana} /></p>
      <p className="text-ink/75"><Furigana text={translation} enabled={furigana} /></p>
    </div>
  );
}

function CheckCard({ card, furigana }: { card: Extract<LessonCardData, { type: "check" }>; furigana: boolean }) {
  const [selected, setSelected] = useState<number | null>(null);
  const [checked, setChecked] = useState(false);
  const correct = selected === card.answerIndex;

  return (
    <div>
      <p><Furigana text={card.prompt} enabled={furigana} /></p>
      <div className="mt-4 flex flex-col gap-3" role="group" aria-label="Pilihan coba jawab">
        {card.choices.map((choice, index) => (
          <AnswerChoice
            key={choice}
            marker={String(index + 1)}
            selected={selected === index}
            disabled={checked}
            status={checked && index === card.answerIndex ? "correct" : checked && index === selected ? "wrong" : undefined}
            onSelect={() => setSelected(index)}
          >
            <Japanese text={choice} furigana={furigana} />
          </AnswerChoice>
        ))}
      </div>
      <Button size="lg" className="mt-4" disabled={selected === null || checked} onClick={() => setChecked(true)}>Cek jawaban</Button>
      {checked ? (
        <div className="mt-6" role="status">
          <div className="flex items-start gap-3">
            <Mark right={correct} />
            <div className="min-w-0">
              <p className={`text-lg font-bold ${correct ? "text-correct" : "text-wrong"}`}>{correct ? "Benar." : "Belum tepat."} <Japanese text={card.choices[card.answerIndex]!} furigana={furigana} /></p>
              <p className="mt-1 text-ink/80"><Furigana text={card.explanation} enabled={furigana} /></p>
            </div>
          </div>
          {/* Audio memuat jawabannya, jadi baru tampil setelah dicek. */}
          <div className="mt-4"><PracticeAudio segments={card.audioSegments} framed={false} playLimit={null} /></div>
        </div>
      ) : null}
    </div>
  );
}

/** Kartu ini punya pemutar sendiri, atau suaranya membocorkan jawaban kalau tampil dari awal. */
const ownAudio = new Set<LessonCardData["type"]>(["check", "urutkan", "balas-chat", "dialog"]);

function OrderingCardBody({ card, furigana }: { card: Extract<LessonCardData, { type: "urutkan" }>; furigana: boolean }) {
  const [done, setDone] = useState(false);
  return (
    <>
      <OrderingBoard activity={orderingActivityFromCard(card, card.id)} furigana={furigana} onComplete={() => setDone(true)} />
      {/* Audio dibaca sesuai urutan yang benar, jadi baru tampil setelah selesai. */}
      {done ? <PracticeAudio segments={card.audioSegments} framed={false} playLimit={null} /> : null}
    </>
  );
}

export function LessonCardBody({ card, furigana }: { card: LessonCardData; furigana: boolean }) {
  const audioReady = card.audioSegments.some((segment) => Boolean(segment.audioSrc));

  return (
    <div className="flex min-w-0 flex-col gap-5">
      {audioReady && !ownAudio.has(card.type) ? <PracticeAudio segments={card.audioSegments} framed={false} playLimit={null} /> : null}

      {card.type === "hook" ? <div className="text-lg leading-8"><StoryLineView line={{ speaker: card.speaker, text: card.situation }} furigana={furigana} /></div> : null}

      {card.type === "term" ? (
        <div>
          <p className="text-ink/80"><Furigana text={card.note} enabled={furigana} /></p>
          <div className="mt-4 divide-y-2 divide-line">
            {card.terms.map((term) => (
              <section key={term.id} className="grid gap-x-6 gap-y-1 py-4 sm:grid-cols-[12rem_minmax(0,1fr)]" aria-label={stripFurigana(term.meaning)}>
                <div className="flex items-center justify-between gap-2 self-start sm:justify-start">
                  <p className="min-w-0 break-words font-display text-3xl font-extrabold" lang="ja">
                    <Furigana text={term.word === term.reading || stripFurigana(term.word) !== term.word ? term.word : `{${term.word}|${term.reading}}`} enabled={furigana} />
                  </p>
                  <div className="flex shrink-0 items-center">
                    <WordAudio audioSrc={term.audioSegments[0]?.audioSrc} label={`Putar suara ${stripFurigana(term.word)}`} />
                    <WritingButton compact word={term.word} />
                  </div>
                </div>
                <div className="min-w-0 sm:pt-2">
                  <p className="mb-2 font-bold"><Furigana text={term.meaning} enabled={furigana} /></p>
                  <Example {...term.example} furigana={furigana} />
                </div>
              </section>
            ))}
          </div>
        </div>
      ) : null}

      {card.type === "pattern" ? (
        <div className="flex flex-col gap-6">
          {/* Pola kalimatnya jadi nama stasiun, cara menyusunnya tertulis di bawah garis jalur. */}
          <div>
            <StationSign><p className="break-words py-2 font-display text-3xl font-extrabold"><Japanese text={card.pattern} furigana={furigana} /></p></StationSign>
            <p className="mt-2 text-center font-bold"><Furigana text={card.form} enabled={furigana} /></p>
          </div>
          <div>
            <h2 className="font-display text-lg font-extrabold">Kapan dipakai</h2>
            <p className="mt-1 text-ink/80"><Furigana text={card.whenToUse} enabled={furigana} /></p>
          </div>
          <div className="flex flex-col gap-4 bg-soft px-4 py-4 sm:px-5">
            {card.examples.map((example) => <Example key={example.japanese} {...example} furigana={furigana} />)}
          </div>
          <div>
            <h2 className="font-display text-lg font-extrabold">Beda dengan bahasa Indonesia</h2>
            <p className="mt-1 text-ink/80"><Furigana text={card.indonesianDifference} enabled={furigana} /></p>
          </div>
        </div>
      ) : null}

      {card.type === "mistake" ? (
        <div className="divide-y-2 divide-line">
          {card.mistakes.map((mistake, index) => (
            <section key={`${mistake.wrong}-${index}`} className="py-5 first:pt-0">
              <p className="font-bold"><Furigana text={mistake.context} enabled={furigana} /></p>
              <div className="mt-3 flex items-start gap-3">
                <Mark right={false} />
                <div className="min-w-0">
                  <p className="text-lg"><span className="sr-only">Salah. </span><Japanese text={mistake.wrong} furigana={furigana} /></p>
                  <p className="text-ink/75"><Furigana text={mistake.reason} enabled={furigana} /></p>
                </div>
              </div>
              <div className="mt-4 flex items-start gap-3">
                <Mark right />
                <p className="min-w-0 text-lg font-bold"><span className="sr-only">Benar. </span><Japanese text={mistake.correction} furigana={furigana} /></p>
              </div>
            </section>
          ))}
        </div>
      ) : null}

      {card.type === "check" ? <CheckCard key={card.id} card={card} furigana={furigana} /> : null}

      {card.type === "recap" ? (
        <ol className="flex flex-col gap-6">
          {card.points.map((point, index) => (
            <li key={point} className="flex items-start gap-4">
              <span aria-hidden className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-4 border-action font-display text-xl font-extrabold leading-none">{index + 1}</span>
              <p className="min-w-0 pt-1.5 text-lg leading-8"><Furigana text={point} enabled={furigana} /></p>
            </li>
          ))}
        </ol>
      ) : null}

      {card.type === "urutkan" ? (
        <OrderingCardBody key={card.id} card={card} furigana={furigana} />
      ) : null}

      {card.type === "balas-chat" ? (
        <ChatReplyBoard key={card.id} activity={chatReplyActivityFromCard(card)} furigana={furigana} onComplete={() => undefined} />
      ) : null}

      {card.type === "dialog" ? <DialogPlayer key={card.id} lines={card.lines} furigana={furigana} /> : null}
    </div>
  );
}
