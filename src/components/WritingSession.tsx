"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";

import { BackSign } from "@/components/BackSign";
import { Button } from "@/components/Button";
import { Furigana } from "@/components/Furigana";
import { useGuest } from "@/components/GuestProvider";
import { LevelUp } from "@/components/LevelUp";
import { Lulu } from "@/components/Lulu";
import { StationSign } from "@/components/StationSign";
import { TrainLoading } from "@/components/TrainLoading";
import { canAutoplay, useVoice } from "@/components/useVoice";
import { SpeakerMark, VoiceBars, VoiceButton } from "@/components/VoiceBars";
import { HandwrittenInk, WritingPad, type WritingResult } from "@/components/WritingPad";
import { cn } from "@/lib/cn";
import { formatStampDate, stampTilt } from "@/lib/date-stamp";
import { loadWritingUnit, unitsOfLine, type WritingCharacter, type WritingUnit } from "@/lib/goresan";
import { toLocalDateKey } from "@/lib/review";
import { playSound, setSoundEnabled } from "@/lib/sound";
import {
  finishWritingUnit,
  addWritingTime,
  formatKun,
  mapOfLine,
  recallOrder,
  savedWritingRound,
  saveWritingRound,
  unitAfter,
  wordWithReading,
  writingLessonId,
  writingStamp,
} from "@/lib/writing-progress";

interface Round {
  /** Huruf yang ditiru dulu. Kosong kalau langsung menulis dari ingatan. */
  learn: WritingCharacter[];
  recall: WritingCharacter[];
  /** Huruf pertama yang ditampilkan. Lebih dari nol kalau melanjutkan sesi yang ditinggal. */
  start: number;
  /** Putaran untuk huruf yang tadi meleset. */
  repeated: boolean;
}

const textButton = "inline-flex min-h-11 items-center font-bold text-action underline underline-offset-4 hover:decoration-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action";

function freshRound(characters: WritingCharacter[], repeated = false): Round {
  return { learn: characters, recall: recallOrder(characters), start: 0, repeated };
}

const needsRepeat = (result?: WritingResult) => Boolean(result && (result.misses > 0 || result.helped > 0));

export function WritingSession({ unit }: { unit: WritingUnit }) {
  const { id: unitId, chars } = unit;
  const { state, updateGuest } = useGuest();
  const [attempt, setAttempt] = useState(0);
  const [loaded, setLoaded] = useState<{ characters: WritingCharacter[] } | { failed: true; offline: boolean } | null>(null);
  const [round, setRound] = useState<Round | null>(null);
  const [stampedBefore] = useState(() => Boolean(writingStamp(state.stamps, unitId)));
  const [results, setResults] = useState<Record<string, WritingResult>>({});
  const [finished, setFinished] = useState(false);

  useEffect(() => {
    let active = true;
    loadWritingUnit(unitId).then((characters) => {
      if (!active) return;
      const saved = savedWritingRound<WritingResult>(unitId, chars);
      const pick = (letters: string) => [...letters].flatMap((char) => characters.find((item) => item.char === char) ?? []);
      setLoaded({ characters });
      setResults(saved?.results ?? {});
      setRound(saved ? { learn: pick(saved.learn), recall: pick(saved.recall), start: saved.index, repeated: saved.repeated } : freshRound(characters));
    }).catch(() => {
      if (active) setLoaded({ failed: true, offline: !navigator.onLine });
    });
    return () => {
      active = false;
    };
  }, [attempt, chars, unitId]);

  const failed = loaded !== null && "failed" in loaded;
  useEffect(() => {
    if (!failed) return;
    const retry = () => {
      setLoaded(null);
      setAttempt((count) => count + 1);
    };
    window.addEventListener("online", retry);
    return () => window.removeEventListener("online", retry);
  }, [failed]);

  useEffect(() => {
    setSoundEnabled(state.settings.sound);
  }, [state.settings.sound]);

  if (loaded && "failed" in loaded) {
    return (
      <div className="flex min-w-0 flex-col items-start gap-3">
        <BackToMap unit={unit} />
        <div role="alert" className="flex flex-col items-start gap-3">
          <Lulu scene="offline" className="h-36 w-36 pendek:h-24 pendek:w-24" />
          <h1 className="font-judul text-2xl">Goresannya belum sampai</h1>
          <p className="text-ink/75">{loaded.offline ? "Kamu sedang offline. Stasiun yang pernah dibuka tetap bisa dipakai tanpa internet." : "Datanya belum bisa dimuat. Cek internetmu, lalu coba lagi."}</p>
        </div>
        <Button size="lg" onClick={() => { setLoaded(null); setAttempt((count) => count + 1); }}>Coba lagi</Button>
      </div>
    );
  }
  if (!loaded || !round) {
    return <div><BackToMap unit={unit} /><TrainLoading label="Memuat goresan" /></div>;
  }

  if (finished) {
    return (
      <WritingUnitResult
        unit={unit}
        characters={loaded.characters}
        results={results}
        repeated={round.repeated}
        newStampId={stampedBefore || round.repeated ? undefined : writingLessonId(unitId)}
        earnedAt={writingStamp(state.stamps, unit.id)?.earnedAt}
        onRepeat={(characters) => {
          setRound(freshRound(characters, true));
          setFinished(false);
        }}
      />
    );
  }

  function written(char: string, result: WritingResult | null, next: number) {
    if (!round) return;
    const updated = result ? { ...results, [char]: result } : results;
    setResults(updated);
    addWritingTime(new Date());
    const letters = (list: WritingCharacter[]) => list.map((item) => item.char).join("");
    saveWritingRound(next < round.learn.length + round.recall.length
      ? { unit: unit.id, learn: letters(round.learn), recall: letters(round.recall), index: next, results: updated, repeated: round.repeated }
      : null);
  }

  return (
    <WritingRound
      key={round.recall.map((item) => item.char).join("") + round.learn.length}
      unit={unit}
      round={round}
      onSkipLearning={round.learn.length === loaded.characters.length ? () => setRound({ ...freshRound(loaded.characters, round.repeated), learn: [] }) : undefined}
      onWritten={written}
      onAllRecalled={() => updateGuest((current) => finishWritingUnit(current, unit.id, new Date().toISOString()))}
      onClose={() => setFinished(true)}
    />
  );
}

function WritingRound({ unit, round, onSkipLearning, onWritten, onAllRecalled, onClose }: {
  unit: WritingUnit;
  round: Round;
  onSkipLearning?: () => void;
  /** Hasilnya kosong untuk huruf yang ditiru. `next` huruf setelah ini. */
  onWritten: (char: string, result: WritingResult | null, next: number) => void;
  onAllRecalled: () => void;
  onClose: () => void;
}) {
  const { state } = useGuest();
  const [index, setIndex] = useState(round.start);
  const [demo, setDemo] = useState(true);
  const [replay, setReplay] = useState(0);
  const [done, setDone] = useState<WritingResult | null>(null);
  const { play, stop, playing, failed, element } = useVoice();
  const layoutRef = useRef<HTMLDivElement>(null);
  const promptRef = useRef<HTMLDivElement>(null);
  const actionRef = useRef<HTMLDivElement>(null);

  const total = round.learn.length + round.recall.length;
  const recalling = index >= round.learn.length;
  const list = recalling ? round.recall : round.learn;
  const place = recalling ? index - round.learn.length : index;
  const character = list[place]!;
  const kana = mapOfLine(unit.line) === "kana";
  const mode = recalling ? "recall" : demo ? "demo" : "trace";
  const last = index === total - 1;
  const autoSound = state.settings.sound;
  const mainVoice = character.audio ?? character.wordAudio;

  // Suara huruf diputar sekali saat hurufnya muncul. Browser menolak kalau layar belum pernah disentuh.
  useEffect(() => {
    if (!autoSound || !mainVoice || !canAutoplay()) return;
    const timer = window.setTimeout(() => play(mainVoice), 300);
    return () => window.clearTimeout(timer);
  }, [autoSound, index, mainVoice, play]);

  useEffect(() => {
    if (index > 0) promptRef.current?.focus({ preventScroll: true });
  }, [index]);

  // Di layar pendek kotaknya bisa tergulir keluar layar waktu tombol Lanjut ditekan.
  useEffect(() => {
    if (index === round.start && mode === "demo") return;
    layoutRef.current?.querySelector("[data-kotak-tulis]")?.scrollIntoView({ block: "nearest", behavior: "instant" });
    promptRef.current?.scrollIntoView({ block: "nearest", behavior: "instant" });
  }, [index, mode, round.start]);

  useEffect(() => {
    if (done) actionRef.current?.querySelector("button")?.focus({ preventScroll: true });
  }, [done]);

  function complete(result: WritingResult) {
    if (mode === "demo") {
      setDemo(false);
      return;
    }
    setDone(result);
    if (!needsRepeat(result)) playSound("correct", place);
    onWritten(character.char, recalling ? result : null, index + 1);
    if (!recalling) return;
    if (last) onAllRecalled();
  }

  function advance() {
    stop();
    if (last) {
      onClose();
      return;
    }
    setDone(null);
    setDemo(true);
    setIndex(index + 1);
  }

  const say = (src: string) => playing === src ? stop() : play(src);
  const revealed = !recalling || done !== null;

  return (
    <div ref={layoutRef} data-writing-session className="writing-layout grid min-w-0 gap-x-10 gap-y-3 pendek:gap-x-6 pendek:gap-y-2">
      {element}
      <div className="writing-top min-w-0">
        <div className="mb-2 flex items-center justify-between gap-3">
          <BackToMap unit={unit} />
          {onSkipLearning && index === round.start && !recalling && !done ? <button type="button" className={cn(textButton, "text-right")} onClick={onSkipLearning}>Aku sudah hafal</button> : null}
        </div>
        <CharacterRail list={list} place={place} done={done !== null} hidden={recalling} value={index + (done ? 1 : 0)} total={total} />
      </div>

      <div ref={promptRef} tabIndex={-1} className="writing-prompt min-w-0 focus:outline-none">
        <h1 className="sr-only">Menulis {unit.title}</h1>
        <div className="flex min-h-14 items-center justify-between gap-4">
          <p className="min-w-0 break-words font-display font-extrabold leading-tight">
            {recalling ? <span className="block text-sm font-bold text-ink/75">{kana ? "Tulis huruf" : "Tulis kanji"}</span> : null}
            <span className={kana ? "text-4xl" : "text-xl sm:text-2xl pendek:text-xl"}>{(kana ? character.romaji : character.meaning) || (revealed ? character.char : `huruf ke-${place + 1}`)}</span>
          </p>
          {!mainVoice ? null : kana
            ? <VoiceButton speaking={playing === mainVoice} onClick={() => say(mainVoice)} className="shrink-0">{playing === mainVoice ? "Berhenti" : "Dengar"}</VoiceButton>
            : <RoundVoice speaking={playing === mainVoice} label="Dengar" onClick={() => say(mainVoice)} />}
        </div>
      </div>

      <WritingPad key={`${index}-${mode}-${replay}`} character={character} mode={mode} onComplete={complete} onRestart={() => setDone(null)} className="writing-pad" />

      <div ref={actionRef} className="writing-action flex min-h-14 min-w-0 flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <p role="status" className="min-w-0 flex-1 basis-40 font-medium">{statusText(mode, done)}</p>
        {done
          ? <Button size="lg" className="min-w-36" onKeyDown={(event) => { if (event.repeat) event.preventDefault(); }} onClick={advance}>{last ? "Lihat hasil" : "Lanjut"}</Button>
          : mode === "demo"
            ? <button type="button" className={textButton} onClick={() => setDemo(false)}>Langsung tiru</button>
            : mode === "trace"
              ? <button type="button" className={textButton} onClick={() => { setDemo(true); setReplay((count) => count + 1); }}>Lihat contoh lagi</button>
              : null}
      </div>

      <div className="writing-info flex min-w-0 flex-col gap-3">
        <CharacterInfo character={character} revealed={revealed} playing={playing} onSay={say} />
        {failed ? <p role="status" className="text-sm text-ink/75">Suaranya belum bisa dimuat. Cek internetmu, lalu coba lagi.</p> : null}
      </div>
    </div>
  );
}

function statusText(mode: "demo" | "trace" | "recall", done: WritingResult | null): string {
  if (done) {
    if (done.helped > 0) return "Selesai dengan bantuan contoh.";
    return done.misses > 0 ? `Selesai. Tadi meleset ${done.misses} kali.` : "Pas, urutannya benar semua.";
  }
  if (mode === "demo") return "Lihat urutan goresannya.";
  return mode === "trace" ? "Sekarang tiru di kotak." : "Tulis dari ingatanmu.";
}

/** Kata contoh dan bacaan. Saat menulis dari ingatan, huruf yang ditanya jadi kotak kosong. */
function CharacterInfo({ character, revealed, playing, onSay }: { character: WritingCharacter; revealed: boolean; playing: string | null; onSay: (src: string) => void }) {
  const { word, wordAudio } = character;
  const on = character.on?.join("、");
  const kun = character.kun?.map(formatKun).join("、");
  return (
    <>
      {word ? (
        <div className="flex min-w-0 items-center gap-3">
          <div className="min-w-0">
            <p className="text-2xl font-medium leading-relaxed"><Furigana text={wordWithReading(word.text, word.reading, revealed ? undefined : character.char)} /></p>
            <p className="text-ink/75">{word.meaning}</p>
          </div>
          {wordAudio && character.audio ? (
            <RoundVoice speaking={playing === wordAudio} label="Dengar contoh kata" onClick={() => onSay(wordAudio)} />
          ) : null}
        </div>
      ) : null}
      {on || kun ? (
        <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 text-sm text-ink/80">
          {on ? <><dt className="font-bold">On</dt><dd lang="ja" className="break-words">{on}</dd></> : null}
          {kun ? <><dt className="font-bold">Kun</dt><dd lang="ja" className="break-words">{kun}</dd></> : null}
        </dl>
      ) : null}
    </>
  );
}

function RoundVoice({ speaking, label, onClick }: { speaking: boolean; label: string; onClick: () => void }) {
  return <button type="button" aria-label={speaking ? "Berhenti" : label} onClick={onClick} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-2 border-action text-action hover:bg-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action">{speaking ? <VoiceBars /> : <SpeakerMark />}</button>;
}

/** Rel berisi huruf unit ini. Saat menulis dari ingatan, huruf baru terlihat setelah ditulis. */
function CharacterRail({ list, place, done, hidden, value, total }: { list: WritingCharacter[]; place: number; done: boolean; hidden: boolean; value: number; total: number }) {
  return (
    <div role="progressbar" aria-label="Progres menulis" aria-valuemin={0} aria-valuemax={total} aria-valuenow={value} className="relative mt-1 min-w-0">
      <span aria-hidden className="absolute inset-x-1 top-1/2 h-1.5 -translate-y-1/2 bg-line" />
      <ol aria-hidden lang="ja" className={cn("relative flex min-h-8 items-center", list.length > 1 ? "justify-between" : "justify-center")}>
        {list.map((item, index) => {
          const passed = index < place || (index === place && done);
          const current = index === place && !done;
          return (
            <li key={item.char} className={cn("flex aspect-square min-w-0 flex-[0_1_2rem] items-center justify-center rounded-full border-[3px] font-display font-bold leading-none", list.length > 7 ? "text-xs sm:text-base pendek:text-xs" : "text-base", passed ? "border-action bg-action text-action-contrast" : current ? "border-action bg-paper" : "border-line bg-paper text-ink/75")}>
              {!hidden || passed ? item.char : null}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

function BackToMap({ unit }: { unit: WritingUnit }) {
  return <BackSign href={`/menulis/${mapOfLine(unit.line)}`}>Ke peta</BackSign>;
}

function WritingUnitResult({ unit, characters, results, repeated, newStampId, earnedAt, onRepeat }: { unit: WritingUnit; characters: WritingCharacter[]; results: Record<string, WritingResult>; repeated: boolean; newStampId?: string; earnedAt?: string; onRepeat: (characters: WritingCharacter[]) => void }) {
  const router = useRouter();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const units = unitsOfLine(unit.line);
  const place = units.findIndex((item) => item.id === unit.id);
  const following = unitAfter(unit.id);
  const missed = characters.filter((character) => needsRepeat(results[character.char]));
  const kana = mapOfLine(unit.line) === "kana";

  useEffect(() => {
    window.scrollTo(0, 0);
    headingRef.current?.focus({ preventScroll: true });
    const stamp = window.setTimeout(() => playSound("stamp"), 150);
    const departure = window.setTimeout(() => playSound("departure", place), 500);
    return () => {
      window.clearTimeout(stamp);
      window.clearTimeout(departure);
    };
  }, [place]);

  return (
    <div data-writing-result className="flex min-w-0 flex-col gap-7 lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:items-start lg:gap-12 pendek:grid pendek:grid-cols-2 pendek:items-start pendek:gap-6">
      <div className="flex min-w-0 flex-col gap-6">
        <StationSign previous={units[place - 1]?.chars.slice(0, 5)} next={units[place + 1]?.chars.slice(0, 5)}>
          <h1 ref={headingRef} tabIndex={-1} lang="ja" className="font-judul text-3xl leading-snug text-balance focus:outline-none sm:text-4xl">{unit.chars}</h1>
          <p className="mt-1 font-bold">{characters.length} huruf selesai ditulis</p>
        </StationSign>
        {newStampId ? <LevelUp sessionId={null} stampIds={[newStampId]} /> : null}
        <div className="flex items-center gap-5">
          {earnedAt ? <WritingStamp unit={unit} earnedAt={earnedAt} /> : null}
          <p className="min-w-0 text-ink/80">{missed.length > 0
            ? <>Yang masih perlu diulang <span lang="ja" className="font-bold text-ink">{missed.map((character) => character.char).join("、")}</span></>
            : repeated ? "Yang tadi meleset sekarang sudah benar." : "Semua huruf langsung benar dari ingatan."}</p>
        </div>
        <div className="flex flex-col items-stretch gap-3 sm:flex-row sm:flex-wrap pendek:flex-col">
          {following ? <Button size="lg" onClick={() => router.push(`/menulis/${following.id}`)}>Lanjut ke <span lang="ja">{following.chars.slice(0, 5)}</span></Button> : null}
          {missed.length > 0 ? <Button size="lg" variant="secondary" onClick={() => onRepeat(missed)}>Ulangi yang meleset</Button> : null}
        </div>
        <BackToMap unit={unit} />
      </div>
      <section aria-labelledby="tulisanmu" className="min-w-0">
        <h2 id="tulisanmu" className="font-judul text-2xl">Tulisanmu</h2>
        <ul className="mt-3 grid grid-cols-[repeat(auto-fill,minmax(5.25rem,1fr))] gap-x-3 gap-y-4 lg:grid-cols-[repeat(auto-fill,minmax(6.5rem,1fr))]">
          {characters.map((character) => {
            const result = results[character.char];
            const repeat = needsRepeat(result);
            return (
              <li key={character.char} className="min-w-0 text-center">
                <span className={cn("relative block aspect-square overflow-hidden rounded-md border-2 bg-surface", repeat ? "border-dashed border-wrong" : "border-line")}>
                  <InkGuide />
                  {/* Goresan yang diisi contoh tidak punya tinta, jadi huruf cetaknya kelihatan samar di belakang. */}
                  {result?.helped ? <span aria-hidden lang="ja" className="absolute inset-0 flex items-center justify-center font-sans text-5xl leading-none text-ink/25">{character.char}</span> : null}
                  {result ? <HandwrittenInk ink={result.ink} className="relative block h-full w-full" /> : null}
                </span>
                <span className="mt-1.5 block break-words text-sm leading-snug"><span lang="ja" className="font-bold">{character.char}</span> {(kana ? character.romaji : character.meaning) ?? ""}</span>
                {repeat ? <span className="sr-only">Perlu diulang</span> : null}
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}

/** Garis bantu silang seperti di buku latihan menulis. */
function InkGuide(): ReactNode {
  return <svg aria-hidden viewBox="0 0 100 100" className="absolute inset-0 h-full w-full"><path d="M50 0v100M0 50h100" stroke="var(--c-line)" strokeWidth="1.2" strokeDasharray="4 4" /></svg>;
}

/** Cap stasiun menulis, sekeluarga dengan stempel tanggal di hasil latihan. */
function WritingStamp({ unit, earnedAt }: { unit: WritingUnit; earnedAt: string }) {
  const date = formatStampDate(toLocalDateKey(new Date(earnedAt)));
  return (
    <svg role="img" aria-label={`Stempel menulis ${unit.chars}, ${date}`} data-writing-stamp viewBox="0 0 120 120" fill="none" className="date-stamp date-stamp-drop h-28 w-28 shrink-0 text-wrong" style={{ "--stamp-tilt": `${stampTilt(unit.id) * 2}deg` } as CSSProperties}>
      <circle cx="60" cy="60" r="54" stroke="currentColor" strokeWidth="4" />
      <circle cx="60" cy="60" r="48" stroke="currentColor" strokeWidth="1.5" />
      <path d="M22 72h76" stroke="currentColor" strokeWidth="1.5" />
      <text x="60" y="60" lang="ja" fill="currentColor" fontSize="38" fontWeight="800" textAnchor="middle" style={{ fontFamily: "var(--font-display)" }}>{[...unit.chars][0]}</text>
      <text x="60" y="92" fill="currentColor" fontSize="17" fontWeight="700" textAnchor="middle" style={{ fontFamily: "var(--font-display)" }}>{date}</text>
    </svg>
  );
}
