"use client";

import { useState } from "react";

import { AnswerChoice } from "@/components/AnswerChoice";
import { Button } from "@/components/Button";
import { Furigana } from "@/components/Furigana";
import { SpeakerPortrait } from "@/components/SpeakerPortrait";
import { PEMERAN } from "@/config/pemeran";
import type { StoryLine } from "@/content/story-schema";
import type {
  ChatReplyActivity,
  OrderingActivity,
  TapSentenceActivity,
  WordPairActivity,
} from "@/lib/light-activities";
import { sentenceFromTokenOrder } from "@/lib/practice-display";
import { stripFurigana } from "@/lib/furigana";

export function TapSentenceInput({
  activity,
  value,
  disabled,
  furigana,
  onChange,
}: {
  activity: TapSentenceActivity;
  value: number[];
  disabled: boolean;
  furigana: boolean;
  onChange: (order: number[]) => void;
}) {
  const sentence = sentenceFromTokenOrder(activity, value);
  return (
    <div className="flex min-w-0 flex-col gap-4">
      <div className="min-h-14 border-y border-line py-3" aria-live="polite" aria-label="Susunan kalimatmu">
        <p lang="ja" className="break-words text-lg"><Furigana text={sentence || "Pilih potongan kata di bawah."} enabled={furigana} /></p>
      </div>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Potongan kata">
        {activity.tokens.map((token) => {
          const used = value.includes(token.choiceIndex);
          return (
            <button
              key={token.id}
              type="button"
              aria-label={stripFurigana(token.text)}
              aria-pressed={used}
              disabled={disabled || used}
              onClick={() => onChange([...value, token.choiceIndex])}
              className="min-h-11 max-w-full break-words rounded-[10px] border border-line bg-surface px-3 py-2 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Furigana text={token.text} enabled={furigana} />
            </button>
          );
        })}
      </div>
      <Button variant="ghost" className="self-start px-2" disabled={disabled || value.length === 0} onClick={() => onChange([])}>Hapus susunan</Button>
    </div>
  );
}

export function WordPairBoard({ activity, furigana, onComplete }: { activity: WordPairActivity; furigana: boolean; onComplete: () => void }) {
  const [word, setWord] = useState<string | null>(null);
  const [meaning, setMeaning] = useState<string | null>(null);
  const [matched, setMatched] = useState<string[]>([]);
  const [message, setMessage] = useState("Pilih satu kata dan satu arti.");

  function chooseWord(pairId: string) {
    setWord(pairId);
    if (!meaning) return;
    checkPair(pairId, meaning);
  }

  function chooseMeaning(pairId: string) {
    setMeaning(pairId);
    if (!word) return;
    checkPair(word, pairId);
  }

  function checkPair(wordId: string, meaningId: string) {
    if (wordId === meaningId) {
      const next = [...matched, wordId];
      setMatched(next);
      setMessage(next.length === activity.pairs.length ? "Semua pasangan benar." : "Pasangan benar. Lanjutkan.");
      if (next.length === activity.pairs.length) onComplete();
    } else {
      setMessage("Belum tepat. Coba arti yang lain.");
    }
    setWord(null);
    setMeaning(null);
  }

  const group = (items: WordPairActivity["terms"], side: "word" | "meaning") => (
    <div className="min-w-0" role="group" aria-label={side === "word" ? "Kata" : "Arti"}>
      <p className="mb-2 font-medium">{side === "word" ? "Kata" : "Arti"}</p>
      <div className="flex flex-col gap-2">
        {items.map((item) => {
          const done = matched.includes(item.pairId);
          const selected = (side === "word" ? word : meaning) === item.pairId;
          return (
            <button
              key={item.pairId}
              type="button"
              aria-label={stripFurigana(item.text)}
              aria-pressed={selected}
              disabled={done}
              onClick={() => side === "word" ? chooseWord(item.pairId) : chooseMeaning(item.pairId)}
              className={`min-h-11 min-w-0 break-words rounded-[10px] border bg-surface px-3 py-2 text-left text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action disabled:cursor-default ${done ? "border-correct text-correct" : selected ? "border-action" : "border-line"}`}
            >
              <Furigana text={item.text} enabled={furigana} />
            </button>
          );
        })}
      </div>
    </div>
  );

  return (
    <div className="flex min-w-0 flex-col gap-5">
      <div className="grid min-w-0 grid-cols-2 gap-3">
        {group(activity.terms, "word")}
        {group(activity.meanings, "meaning")}
      </div>
      <p role="status" className="text-sm text-ink/75">{message}</p>
      <p className="text-sm text-ink/65">{matched.length} dari {activity.pairs.length} pasangan selesai.</p>
    </div>
  );
}

export function OrderingBoard({ activity, furigana, onComplete }: { activity: OrderingActivity; furigana: boolean; onComplete: () => void }) {
  const [order, setOrder] = useState(() => activity.items.map((item) => item.id));
  const [message, setMessage] = useState("Gunakan tombol naik atau turun, lalu cek urutanmu.");
  const items = new Map(activity.items.map((item) => [item.id, item]));

  function move(index: number, offset: -1 | 1) {
    const target = index + offset;
    if (target < 0 || target >= order.length) return;
    const next = [...order];
    [next[index], next[target]] = [next[target]!, next[index]!];
    setOrder(next);
    setMessage("Kartu dipindahkan. Cek urutan kalau sudah siap.");
  }

  function check() {
    const correct = order.every((id, index) => id === activity.correctOrder[index]);
    setMessage(correct ? "Urutannya sudah cocok." : "Belum cocok. Coba tukar posisi kartunya.");
    if (correct) onComplete();
  }

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <ol aria-label="Urutan kartu" className="flex min-w-0 flex-col gap-2">
        {order.map((id, index) => {
          const item = items.get(id)!;
          return (
            <li key={id} data-order-id={id} className="flex min-w-0 items-center gap-2 rounded-[10px] border border-line bg-surface p-2">
              <span className="w-6 shrink-0 text-center text-sm text-ink/65" aria-hidden>{index + 1}</span>
              <span className="min-w-0 flex-1 break-words font-medium"><Furigana text={item.text} enabled={furigana} /></span>
              <div className="flex shrink-0 gap-1">
                <button
                  type="button"
                  aria-label={`Pindahkan ${stripFurigana(item.text)} ke atas`}
                  disabled={index === 0}
                  onClick={() => move(index, -1)}
                  className="min-h-11 rounded-[10px] border border-line px-3 text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action disabled:opacity-40"
                >Naik</button>
                <button
                  type="button"
                  aria-label={`Pindahkan ${stripFurigana(item.text)} ke bawah`}
                  disabled={index === order.length - 1}
                  onClick={() => move(index, 1)}
                  className="min-h-11 rounded-[10px] border border-line px-3 text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action disabled:opacity-40"
                >Turun</button>
              </div>
            </li>
          );
        })}
      </ol>
      <p className="sr-only" aria-live="polite">Urutan sekarang: {order.map((id) => stripFurigana(items.get(id)?.text ?? "")).join(", ")}</p>
      <Button className="self-start" onClick={check}>Cek urutan</Button>
      <p role="status" className="text-sm text-ink/75">{message}</p>
    </div>
  );
}

interface DialogueLine extends StoryLine {
  id?: string;
}

export function DialogBubbles({ lines, furigana }: { lines: readonly DialogueLine[]; furigana: boolean }) {
  return (
    <ol aria-label="Percakapan" className="flex min-w-0 flex-col gap-3">
      {lines.map((line, index) => {
        const right = index % 2 === 1;
        const portrait = <SpeakerPortrait id={line.speaker} />;
        return (
          <li key={line.id ?? `${line.speaker}-${index}`} className={`flex min-w-0 items-start gap-2 ${right ? "justify-end" : "justify-start"}`}>
            {right ? null : portrait}
            <div className={`min-w-0 max-w-[85%] rounded-[10px] border border-line p-3 ${right ? "bg-action text-action-contrast" : "bg-surface"}`}>
              <p className="text-xs font-medium">{PEMERAN[line.speaker].name}</p>
              <p className="mt-1 break-words"><Furigana text={line.text} enabled={furigana} /></p>
              {line.translation ? <p className={`mt-1 break-words text-sm ${right ? "text-action-contrast/80" : "text-ink/70"}`}><Furigana text={line.translation} enabled={furigana} /></p> : null}
            </div>
            {right ? portrait : null}
          </li>
        );
      })}
    </ol>
  );
}

export function ChatReplyBoard({ activity, furigana, onComplete }: { activity: ChatReplyActivity; furigana: boolean; onComplete: () => void }) {
  const first = activity.turns[0]!;
  const [turnIndex, setTurnIndex] = useState(0);
  const [messages, setMessages] = useState<DialogueLine[]>([{
    id: "pesan-0",
    speaker: first.speaker,
    text: first.text,
    translation: first.translation,
  }]);
  const finished = turnIndex >= activity.turns.length;
  const turn = activity.turns[turnIndex];

  function reply(choiceId: string) {
    if (!turn || finished) return;
    const choice = turn.choices.find((item) => item.id === choiceId);
    if (!choice) return;
    const nextIndex = turnIndex + 1;
    const nextTurn = activity.turns[nextIndex];
    const additions: DialogueLine[] = [{
      id: `balasan-${turnIndex}`,
      speaker: "raka",
      text: choice.text,
      translation: choice.translation,
    }];
    if (nextTurn) {
      additions.push({
        id: `pesan-${nextIndex}`,
        speaker: nextTurn.speaker,
        text: nextTurn.text,
        translation: nextTurn.translation,
      });
    }
    setMessages((current) => [...current, ...additions]);
    setTurnIndex(nextIndex);
    if (!nextTurn) onComplete();
  }

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <div role="log" aria-live="polite" aria-relevant="additions" aria-label="Chat dengan tokoh">
        <DialogBubbles lines={messages} furigana={furigana} />
      </div>
      {turn ? (
        <div className="flex flex-col gap-2" role="group" aria-label={`Pilihan balasan untuk giliran ${turnIndex + 1}`}>
          {turn.choices.map((choice, index) => (
            <AnswerChoice key={choice.id} marker={String(index + 1)} onSelect={() => reply(choice.id)}>
              <Furigana text={choice.text} enabled={furigana} className="block" />
              {choice.translation ? <Furigana text={choice.translation} enabled={furigana} className="mt-1 block text-sm text-ink/65" /> : null}
            </AnswerChoice>
          ))}
        </div>
      ) : null}
      <p role="status" className="text-sm text-ink/75">
        {finished ? "Chat selesai. Tiga balasan sudah terkirim." : `Giliran ${turnIndex + 1} dari ${activity.turns.length}. Pilih balasan untuk Raka.`}
      </p>
    </div>
  );
}
