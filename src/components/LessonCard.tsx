"use client";

import { Check, X } from "lucide-react";
import { useState } from "react";

import { AnswerChoice } from "@/components/AnswerChoice";
import { Furigana } from "@/components/Furigana";
import { ChatReplyBoard, DialogPlayer, OrderingBoard } from "@/components/LightActivities";
import { PracticeAudio, WordAudio } from "@/components/PracticeAudio";
import { StoryLineView } from "@/components/StoryLineView";
import type { LessonCard as LessonCardData } from "@/content/lesson-schema";
import { chatReplyActivityFromCard, orderingActivityFromCard } from "@/lib/light-activities";
import { stripFurigana } from "@/lib/furigana";

function Japanese({ text, furigana }: { text: string; furigana: boolean }) {
  return <span lang="ja" className="break-words"><Furigana text={text} enabled={furigana} /></span>;
}

function Example({ japanese, translation, furigana }: { japanese: string; translation: string; furigana: boolean }) {
  return (
    <div className="border-t border-line py-3">
      <p className="text-lg"><Japanese text={japanese} furigana={furigana} /></p>
      <p className="mt-1 text-sm text-ink/70"><Furigana text={translation} enabled={furigana} /></p>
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
      <button
        type="button"
        disabled={selected === null || checked}
        onClick={() => setChecked(true)}
        className="mt-4 inline-flex min-h-11 items-center rounded-[10px] border border-action bg-action px-4 font-medium text-action-contrast focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action disabled:cursor-not-allowed disabled:opacity-50"
      >
        Cek jawaban
      </button>
      {checked ? (
        <div className="mt-4 border-t border-line pt-4" role="status">
          <p className={`flex items-start gap-2 font-medium ${correct ? "text-correct" : "text-wrong"}`}>
            {correct ? <Check aria-hidden className="shrink-0" /> : <X aria-hidden className="shrink-0" />}
            <span>{correct ? "Benar." : "Belum tepat."} <Japanese text={card.choices[card.answerIndex]!} furigana={furigana} /></span>
          </p>
          <p className="mt-2 text-sm text-ink/75"><Furigana text={card.explanation} enabled={furigana} /></p>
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
          <p className="text-ink/75"><Furigana text={card.note} enabled={furigana} /></p>
          <div className="mt-3">
            {card.terms.map((term) => (
              <section key={term.id} className="border-t border-line py-4" aria-label={stripFurigana(term.meaning)}>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <p className="font-display text-2xl font-bold" lang="ja">
                    <Furigana text={term.word === term.reading || stripFurigana(term.word) !== term.word ? term.word : `{${term.word}|${term.reading}}`} enabled={furigana} />
                  </p>
                  <WordAudio audioSrc={term.audioSegments[0]?.audioSrc} label={`Putar suara ${stripFurigana(term.word)}`} />
                  <p className="text-ink/75"><Furigana text={term.meaning} enabled={furigana} /></p>
                </div>
                <p className="mt-3 text-lg"><Japanese text={term.example.japanese} furigana={furigana} /></p>
                <p className="mt-1 text-sm text-ink/70"><Furigana text={term.example.translation} enabled={furigana} /></p>
              </section>
            ))}
          </div>
        </div>
      ) : null}

      {card.type === "pattern" ? (
        <div>
          <p className="font-display text-2xl font-bold"><Japanese text={card.pattern} furigana={furigana} /></p>
          <dl className="mt-4 flex flex-col gap-3">
            <div><dt className="font-medium">Bentuknya</dt><dd className="mt-1 text-ink/75"><Furigana text={card.form} enabled={furigana} /></dd></div>
            <div><dt className="font-medium">Kapan dipakai</dt><dd className="mt-1 text-ink/75"><Furigana text={card.whenToUse} enabled={furigana} /></dd></div>
          </dl>
          <div className="mt-4">
            {card.examples.map((example) => <Example key={example.japanese} {...example} furigana={furigana} />)}
          </div>
          <div className="border-t border-line pt-4">
            <h3 className="font-medium">Beda dengan bahasa Indonesia</h3>
            <p className="mt-2 text-ink/75"><Furigana text={card.indonesianDifference} enabled={furigana} /></p>
          </div>
        </div>
      ) : null}

      {card.type === "mistake" ? (
        <div>
          {card.mistakes.map((mistake, index) => (
            <section key={`${mistake.wrong}-${index}`} className="border-t border-line py-4">
              <p className="text-ink/75"><Furigana text={mistake.context} enabled={furigana} /></p>
              <p className="mt-3 flex items-start gap-2 text-wrong"><X aria-hidden className="mt-1 shrink-0" size={19} /><Japanese text={mistake.wrong} furigana={furigana} /></p>
              <p className="mt-2 text-sm text-ink/75"><Furigana text={mistake.reason} enabled={furigana} /></p>
              <p className="mt-3 flex items-start gap-2 text-correct"><Check aria-hidden className="mt-1 shrink-0" size={19} /><Japanese text={mistake.correction} furigana={furigana} /></p>
            </section>
          ))}
        </div>
      ) : null}

      {card.type === "check" ? <CheckCard key={card.id} card={card} furigana={furigana} /> : null}

      {card.type === "recap" ? (
        <ol className="flex list-decimal flex-col gap-4 pl-6">
          {card.points.map((point) => <li key={point} className="pl-1 text-lg leading-8"><Furigana text={point} enabled={furigana} /></li>)}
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
