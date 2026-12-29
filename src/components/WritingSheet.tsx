"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";

import { Button } from "@/components/Button";
import { WordAudio } from "@/components/PracticeAudio";
import { TrainLoading } from "@/components/TrainLoading";
import { WritingPad } from "@/components/WritingPad";
import { cn } from "@/lib/cn";
import { stripFurigana } from "@/lib/furigana";
import { loadWritingCharacters, type WritingCharacter } from "@/lib/goresan";
import { writableCharacters } from "@/lib/light-activities";

/** Satu petak kertas genkouyoushi dengan pensil yang sedang menggores. */
export function WritingMark({ className }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 32 32" className={cn("h-7 w-7 shrink-0", className)} fill="none">
      <path d="M19.5 6H3v23h23V12.5" stroke="currentColor" strokeWidth="2.4" />
      <path d="M14.5 8.5v18M5.5 17.5h18" stroke="currentColor" strokeWidth="1.4" strokeDasharray="2.4 2.4" opacity=".55" />
      <path d="M7.5 25c4-1 7-3.6 9-7.5" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" />
      <path d="M16 18.5l1.2-5L27 3.7a2 2 0 0 1 2.8 0l.6.6a2 2 0 0 1 0 2.8L20.8 17z" fill="currentColor" />
    </svg>
  );
}

/** お.きる jadi お(きる): yang di dalam kurung ditulis dengan hiragana di belakang kanjinya. */
function kunReading(reading: string): string {
  const [stem, ending] = reading.split(".");
  return ending ? `${stem}(${ending})` : reading;
}

/** Arti dan bacaan singkat. Kosong kalau datanya belum ada. */
export function CharacterNote({ character, className }: { character: WritingCharacter; className?: string }) {
  const on = character.on?.slice(0, 2) ?? [];
  const kun = [...new Set((character.kun ?? []).map(kunReading))].slice(0, 2);
  if (!character.meaning && !character.romaji && on.length + kun.length === 0) return null;
  return (
    <div className={cn("min-w-0 leading-snug", className)}>
      {character.romaji || character.meaning ? <p className="font-bold">{character.romaji || character.meaning}</p> : null}
      {on.length + kun.length > 0 ? <p lang="ja" className="text-sm text-ink/75">{[...on, ...kun].join("、")}</p> : null}
    </div>
  );
}

type Step = "demo" | "trace" | "recall";

/** Jeda sebentar supaya huruf yang utuh sempat terlihat sebelum giliran menulis. */
const DEMO_REST = 700;

/** Kotak tulis: contoh dulu, lalu menjiplak. Tanpa animasi, contohnya diam sampai pengguna siap. */
export function useDemoRest(onReady: () => void): () => void {
  const timerRef = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timerRef.current), []);
  return () => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(onReady, DEMO_REST);
  };
}

/** Contoh, menjiplak, lalu kalau mau menulis tanpa contoh. Beri `key` baru tiap ganti huruf. */
function WritingSteps({ character, onTraced, next }: {
  character: WritingCharacter;
  onTraced: () => void;
  /** Tombol utama setelah huruf jadi. */
  next: { label: string; onClick: () => void };
}) {
  const [step, setStep] = useState<Step>("demo");
  const [done, setDone] = useState(false);
  const padRef = useRef<HTMLDivElement>(null);
  const actionsRef = useRef<HTMLDivElement>(null);
  const rest = useDemoRest(() => setStep((current) => current === "demo" ? "trace" : current));

  function go(target: Step) {
    setStep(target);
    setDone(false);
  }

  function complete() {
    if (step === "demo") {
      rest();
      return;
    }
    const fromPad = padRef.current?.contains(document.activeElement);
    setDone(true);
    if (step === "trace") onTraced();
    // Yang memakai keyboard langsung sampai di tombol lanjutannya.
    if (fromPad) requestAnimationFrame(() => actionsRef.current?.querySelector<HTMLElement>("[data-next]")?.focus({ preventScroll: true }));
  }

  const other: { label: string; target: Step } = step === "demo"
    ? { label: "Tulis sekarang", target: "trace" }
    : done && step === "trace" ? { label: "Coba tanpa contoh", target: "recall" } : { label: "Lihat contohnya lagi", target: "demo" };

  return (
    <>
      <div ref={padRef} className="lembar-tulis-kotak"><WritingPad key={step} character={character} mode={step} onComplete={complete} onRestart={() => setDone(false)} /></div>
      <div ref={actionsRef} className="lembar-tulis-tombol flex min-h-13 items-center justify-between gap-x-3 pendek:flex-col pendek:items-start pendek:justify-end">
        <button type="button" onClick={() => go(other.target)} className="min-h-11 text-left font-bold text-action underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action">{other.label}</button>
        {done ? <Button data-next size="lg" className="shrink-0" onClick={next.onClick}>{next.label}</Button> : null}
      </div>
    </>
  );
}

function SheetBody({ chars, onClose }: { chars: string[]; onClose: () => void }) {
  const [attempt, setAttempt] = useState(0);
  const [data, setData] = useState<{ attempt: number; characters: WritingCharacter[] | null } | null>(null);
  const [active, setActive] = useState(() => Math.max(0, chars.findIndex((char) => /\p{Script=Han}/u.test(char))));
  const [written, setWritten] = useState<string[]>([]);
  const stopsRef = useRef<HTMLOListElement>(null);
  const loaded = data?.attempt === attempt ? data : null;
  const characters = loaded?.characters ?? null;
  const joined = chars.join("");

  useEffect(() => {
    let current = true;
    loadWritingCharacters(Array.from(joined)).then(
      (found) => { if (current) setData({ attempt, characters: found.length > 0 ? found : null }); },
      () => { if (current) setData({ attempt, characters: null }); },
    );
    return () => { current = false; };
  }, [attempt, joined]);

  useEffect(() => {
    const list = stopsRef.current;
    const stop = list?.children[active] as HTMLElement | undefined;
    if (list && stop) list.scrollLeft = stop.offsetLeft - (list.clientWidth - stop.offsetWidth) / 2;
  }, [active, characters]);

  if (!loaded) return <TrainLoading label="Menyiapkan kertas" />;
  if (!characters) {
    return (
      <div className="flex flex-col items-start gap-4 py-8">
        <p role="alert" className="font-display text-xl font-extrabold">Contoh goresannya belum bisa dimuat.</p>
        <p className="text-ink/80">Cek sambungan internetmu, lalu coba lagi.</p>
        <Button size="lg" onClick={() => setAttempt((value) => value + 1)}>Coba muat lagi</Button>
      </div>
    );
  }

  const index = Math.min(active, characters.length - 1);
  const character = characters[index]!;
  const last = index === characters.length - 1;

  return (
    <>
      {characters.length > 1 ? (
        <ol ref={stopsRef} aria-label="Huruf di kata ini" className="lembar-tulis-jalur relative flex overflow-x-auto">
          {characters.map((item, position) => (
            <li key={item.char} className="relative flex shrink-0 justify-center">
              {position < characters.length - 1 ? <span aria-hidden className="absolute left-1/2 top-1/2 h-1.5 w-full -translate-y-1/2 bg-action" /> : null}
              <button
                type="button"
                lang="ja"
                aria-current={position === index ? "step" : undefined}
                aria-label={written.includes(item.char) ? `${item.char}, sudah ditulis` : item.char}
                onClick={() => setActive(position)}
                className="group relative flex h-11 w-13 items-center justify-center focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-action"
              >
                <span className={cn(
                  "flex items-center justify-center rounded-full border-action font-display font-extrabold leading-none",
                  position === index ? "h-11 w-11 border-[5px] bg-surface text-xl text-ink" : "h-9 w-9 border-4 text-base",
                  position !== index && (written.includes(item.char) ? "bg-action text-action-contrast" : "bg-surface text-ink group-hover:bg-soft"),
                )}>{item.char}</span>
              </button>
            </li>
          ))}
        </ol>
      ) : null}
      <div className="lembar-tulis-ket flex min-h-12 py-1 items-center justify-between gap-2">
        <CharacterNote character={character} />
        <WordAudio key={character.char} audioSrc={character.audio} label={`Putar suara ${character.char}`} />
      </div>
      <WritingSteps
        key={character.char}
        character={character}
        onTraced={() => setWritten((current) => current.includes(character.char) ? current : [...current, character.char])}
        next={last ? { label: "Selesai", onClick: onClose } : { label: "Huruf berikutnya", onClick: () => setActive(index + 1) }}
      />
    </>
  );
}

function WritingSheet({ word, chars, onClosed }: { word: string; chars: string[]; onClosed: () => void }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const pressedBackdrop = useRef(false);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (!dialog.open) dialog.showModal();
    titleRef.current?.focus({ preventScroll: true });
    const root = document.documentElement;
    const before = root.style.overflow;
    root.style.overflow = "hidden";
    return () => {
      root.style.overflow = before;
    };
  }, []);

  return (
    <dialog
      ref={dialogRef}
      aria-modal="true"
      aria-labelledby={titleId}
      onClose={onClosed}
      // Goresan yang mulai di kotak lalu lepas di luar kertas tidak boleh menutup lembar ini.
      onPointerDown={(event) => { pressedBackdrop.current = event.target === event.currentTarget; }}
      onClick={(event) => {
        if (event.target === event.currentTarget && pressedBackdrop.current) event.currentTarget.close();
      }}
      className="line-picker lembar-tulis m-0 mx-auto mt-auto w-full max-w-none overflow-y-auto overscroll-contain border-t-[10px] border-action bg-surface p-0 text-left text-base font-normal text-ink sm:my-auto sm:max-w-md sm:rounded-md sm:border-2 sm:border-t-[10px]"
    >
      <div className="lembar-tulis-isi px-4 pb-[calc(0.5rem+env(safe-area-inset-bottom))] pt-2 sm:px-6">
        <div className="lembar-tulis-judul flex items-center justify-between gap-3">
          <h2 id={titleId} ref={titleRef} tabIndex={-1} className="min-w-0 break-words font-display text-xl font-extrabold leading-tight focus:outline-none"><span className="sr-only">Cara nulis </span><span lang="ja">{word}</span></h2>
          <button type="button" onClick={() => dialogRef.current?.close()} className="-mr-2 min-h-11 shrink-0 px-2 font-bold text-action underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-action">Tutup</button>
        </div>
        <SheetBody chars={chars} onClose={() => dialogRef.current?.close()} />
      </div>
    </dialog>
  );
}

/** Tombol yang membuka lembar cara nulis satu kata. Tidak tampil kalau katanya tidak punya contoh goresan. */
export function WritingButton({ word, compact = false, className, children = "Cara nulisnya" }: {
  word: string;
  /** Hanya gambarnya, untuk baris kosakata. */
  compact?: boolean;
  className?: string;
  children?: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const plain = stripFurigana(word);
  const chars = writableCharacters(plain);
  if (chars.length === 0) return null;
  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        aria-label={compact ? `Cara nulis ${plain}` : undefined}
        onClick={() => setOpen(true)}
        className={cn(
          "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action",
          compact
            ? "inline-flex size-11 shrink-0 items-center justify-center rounded-md text-action hover:bg-soft"
            : "inline-flex min-h-11 items-center gap-2 text-left font-bold text-action underline underline-offset-4",
          className,
        )}
      >
        <WritingMark />
        {compact ? null : <span>{children}</span>}
      </button>
      {open ? <WritingSheet word={plain} chars={chars} onClosed={() => setOpen(false)} /> : null}
    </>
  );
}
