"use client";

import { useState } from "react";

import { Button } from "@/components/Button";
import type { TapSentenceActivity, WordPairActivity } from "@/lib/light-activities";

export function TapSentenceInput({
  activity,
  value,
  disabled,
  onChange,
}: {
  activity: TapSentenceActivity;
  value: number[];
  disabled: boolean;
  onChange: (order: number[]) => void;
}) {
  const sentence = value.map((choiceIndex) => activity.tokens.find((token) => token.choiceIndex === choiceIndex)?.text ?? "").join(" ");
  return (
    <div className="flex min-w-0 flex-col gap-4">
      <div className="min-h-14 border-y border-line py-3" aria-live="polite" aria-label="Susunan kalimatmu">
        <p lang="ja" className="break-words text-lg">{sentence || "Pilih potongan kata di bawah."}</p>
      </div>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Potongan kata">
        {activity.tokens.map((token) => {
          const used = value.includes(token.choiceIndex);
          return (
            <button
              key={token.id}
              type="button"
              aria-pressed={used}
              disabled={disabled || used}
              onClick={() => onChange([...value, token.choiceIndex])}
              className="min-h-11 max-w-full break-words rounded-[10px] border border-line bg-surface px-3 py-2 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action disabled:cursor-not-allowed disabled:opacity-45"
            >
              <span lang="ja">{token.text}</span>
            </button>
          );
        })}
      </div>
      <Button variant="ghost" className="self-start px-2" disabled={disabled || value.length === 0} onClick={() => onChange([])}>Hapus susunan</Button>
    </div>
  );
}

export function WordPairBoard({ activity, onComplete }: { activity: WordPairActivity; onComplete: () => void }) {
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
              aria-pressed={selected}
              disabled={done}
              onClick={() => side === "word" ? chooseWord(item.pairId) : chooseMeaning(item.pairId)}
              className={`min-h-11 min-w-0 break-words rounded-[10px] border bg-surface px-3 py-2 text-left text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action disabled:cursor-default ${done ? "border-correct text-correct" : selected ? "border-action" : "border-line"}`}
            >
              <span lang={side === "word" ? "ja" : undefined}>{item.text}</span>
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
