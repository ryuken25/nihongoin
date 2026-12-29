"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";

import { Button } from "@/components/Button";
import { useGuest } from "@/components/GuestProvider";
import { TrainMark } from "@/components/LinePicker";
import { PlaceHeader } from "@/components/PlaceHeader";
import { StationNumber, StationSign } from "@/components/StationSign";
import { cn } from "@/lib/cn";
import { unitsOfLine, type WritingLine, type WritingUnit } from "@/lib/goresan";
import {
  defaultWritingMap,
  finishedUnits,
  kanjiMapOf,
  nextWritingUnit,
  unitsOfMap,
  WRITING_MAPS,
  writingStamp,
  type WritingMapId,
} from "@/lib/writing-progress";

const BADGES: Record<WritingLine, string> = { hiragana: "ひ", katakana: "カ", n5: "N5", n4: "N4", n3: "N3", n2: "N2", n1: "N1" };
/** Jalur kanji yang panjang dibagi per sepuluh stasiun supaya tidak jadi gulungan tanpa ujung. */
const PART_SIZE = 10;

export function writingMapName(map: WritingMapId): string {
  return map === "kana" ? "Hiragana dan katakana" : `Kanji ${map.toUpperCase()}`;
}

export function WritingMap({ map: chosen }: { map?: WritingMapId }) {
  const router = useRouter();
  const { state } = useGuest();
  const { stamps } = state;
  const exam = state.onboarding.exam;
  const map = chosen ?? defaultWritingMap(exam, stamps);
  const units = unitsOfMap(map);
  const next = nextWritingUnit(stamps, units);
  const onward = map === "kana" ? kanjiMapOf(exam, stamps) : WRITING_MAPS[WRITING_MAPS.indexOf(map) + 1];

  return (
    <div className="flex min-w-0 flex-col gap-6">
    <PlaceHeader place="shodo" title="Belajar menulis">Lihat urutan goresannya, tebalkan, lalu tulis sendiri dari ingatan.</PlaceHeader>
    <div className="flex min-w-0 flex-col gap-6 lg:grid lg:grid-cols-[20rem_minmax(0,1fr)] lg:items-start xl:grid-cols-[23rem_minmax(0,1fr)]">
      <div className="panel flex min-w-0 flex-col gap-6 lg:sticky lg:top-8">
        <MapSwitch current={map} />
        <section aria-labelledby="jalur-menulis" className="flex min-w-0 flex-col gap-4">
          <div>
            <h2 id="jalur-menulis" className="font-judul text-2xl">{writingMapName(map)}</h2>
            <p className="mt-1 text-ink/75">{finishedUnits(stamps, units)} dari {units.length} stasiun selesai.</p>
          </div>
          {next ? <NextStation unit={next} units={units} /> : (
            <div className="flex flex-col items-start gap-3">
              <p className="text-ink/80">Semua stasiun di jalur ini sudah dicap. Kamu masih bisa mengulang yang mana saja.</p>
              {onward ? <Button size="lg" onClick={() => router.push(`/menulis/${onward}`)}>Lanjut ke kanji {onward.toUpperCase()}</Button> : null}
            </div>
          )}
        </section>
      </div>
      <div className="panel flex min-w-0 flex-col gap-6">
        {map === "kana" ? <>
          <Part title="Hiragana" units={unitsOfLine("hiragana")} next={next} />
          <Part title="Katakana" units={unitsOfLine("katakana")} next={next} />
        </> : <>
          <KanjiParts key={map} units={units} next={next} />
          <p className="text-sm text-ink/75">JLPT tidak punya daftar kanji resmi. Daftar tiap level di sini pilihan kami sendiri.</p>
        </>}
      </div>
    </div>
    </div>
  );
}

/** Pindah jalur: kana berdiri sendiri, lalu lima level kanji. Tautan menulis tidak diunduh lebih dulu, supaya halamannya tersimpan untuk offline saat benar-benar dibuka. */
function MapSwitch({ current }: { current: WritingMapId }) {
  return (
    <nav aria-label="Jalur menulis">
      <ol className="flex max-w-md items-center justify-between">
        {WRITING_MAPS.map((map, index) => (
          <li key={map} data-line={map} className={cn("relative flex items-center", index === 1 && "border-l-2 border-dashed border-line pl-2 min-[22.5rem]:pl-4")}>
            <Link
              href={`/menulis/${map}`}
              prefetch={false}
              scroll={false}
              aria-current={map === current ? "page" : undefined}
              className="group flex min-h-13 min-w-11 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action"
            >
              <StationNumber line={map === "kana" ? "あ" : BADGES[map]} className={cn("max-[22.4rem]:h-11 max-[22.4rem]:w-11", map === current ? "!bg-action !text-action-contrast" : "group-hover:bg-soft")} />
              <span className="sr-only">{writingMapName(map)}</span>
            </Link>
          </li>
        ))}
      </ol>
    </nav>
  );
}

function NextStation({ unit, units }: { unit: WritingUnit; units: WritingUnit[] }) {
  const router = useRouter();
  const place = units.indexOf(unit);
  const kana = unit.line === "hiragana" || unit.line === "katakana";
  return (
    <>
      <StationSign previous={units[place - 1]?.chars.slice(0, 5)} next={units[place + 1]?.chars.slice(0, 5)}>
        <p lang="ja" className={cn("font-display font-extrabold leading-snug", kana ? "whitespace-nowrap text-[clamp(1.75rem,10vw,2.75rem)] lg:text-4xl" : "mx-auto max-w-[5.5em] text-3xl")}>{unit.chars}</p>
        <p className="mt-1 text-sm font-bold">{kana ? unit.title : `Stasiun ${place + 1} dari ${units.length}`}</p>
      </StationSign>
      <Button size="lg" className="min-h-14 text-lg" onClick={() => router.push(`/menulis/${unit.id}`)}>Mulai menulis</Button>
    </>
  );
}

function KanjiParts({ units, next }: { units: WritingUnit[]; next?: WritingUnit }) {
  if (units.length <= PART_SIZE + 2) return <StationList units={units} next={next} />;
  const parts = Array.from({ length: Math.ceil(units.length / PART_SIZE) }, (_, index) => index * PART_SIZE);
  return parts.map((start) => {
    const part = units.slice(start, start + PART_SIZE);
    return <Part key={start} title={`Stasiun ${start + 1} sampai ${start + part.length}`} units={part} next={next} openWithoutNext={start === 0} />;
  });
}

/** Satu ruas jalur yang bisa dibuka tutup. Yang berisi stasiun berikutnya sudah terbuka. */
function Part({ title, units, next, openWithoutNext = true }: { title: string; units: WritingUnit[]; next?: WritingUnit; openWithoutNext?: boolean }) {
  const { state } = useGuest();
  return (
    <details className="rincian border-b-2 border-line pb-2" open={next ? units.includes(next) : openWithoutNext}>
      <summary className="min-h-13 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action">
        <span className="flex min-w-0 flex-1 flex-wrap items-baseline justify-between gap-x-3">
          <span className="font-display text-xl font-extrabold">{title}</span>
          <span className="text-sm text-ink/75">{finishedUnits(state.stamps, units)} dari {units.length}</span>
        </span>
      </summary>
      <StationList units={units} next={next} />
    </details>
  );
}

function StationList({ units, next }: { units: WritingUnit[]; next?: WritingUnit }) {
  const half = Math.ceil(units.length / 2);
  return (
    <ol className="xl:columns-2 xl:gap-8">
      {units.map((unit, index) => (
        <li key={unit.id} className="relative break-inside-avoid">
          {index < units.length - 1 ? <Rail className={index === half - 1 ? "xl:hidden" : undefined} /> : null}
          <Station unit={unit} isNext={unit === next} />
        </li>
      ))}
    </ol>
  );
}

function Rail({ className }: { className?: string }) {
  return <span aria-hidden className={cn("absolute -bottom-9 left-[1.125rem] top-9 w-3 bg-action", className)} />;
}

function Station({ unit, isNext }: { unit: WritingUnit; isNext: boolean }) {
  const { state } = useGuest();
  const kana = unit.line === "hiragana" || unit.line === "katakana";
  const stamped = Boolean(writingStamp(state.stamps, unit.id));
  const number = unit.id.slice(-2);
  let mark: ReactNode = null;
  if (stamped) mark = <DoneStamp tilt={Number(number) % 2 ? "-rotate-12" : "rotate-6"} />;
  else if (isNext) mark = <TrainMark className="h-8 w-11 shrink-0 text-action" />;
  return (
    <Link href={`/menulis/${unit.id}`} prefetch={false} data-unit={unit.id} className="flex min-h-18 items-center gap-3 rounded-lg py-2 pr-2 hover:bg-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action sm:gap-4">
      <StationNumber line={BADGES[unit.line]} number={number} className="relative z-10" />
      <span className="min-w-0 flex-1">
        <span lang="ja" className={cn("block font-display font-bold leading-snug", kana ? "whitespace-nowrap text-2xl tracking-[0.12em] xl:text-xl 2xl:text-2xl" : "text-balance text-xl xl:text-lg 2xl:text-xl")}>{unit.chars}</span>
        {kana ? <span className="block text-sm text-ink/75">{unit.title}</span> : null}
        {stamped ? <span className="sr-only">Sudah dicap</span> : null}
      </span>
      {mark}
    </Link>
  );
}

/** Cap merah yang sama dengan kartu cap mingguan di Belajar. */
function DoneStamp({ tilt }: { tilt: string }) {
  return <span aria-hidden lang="ja" className={cn("flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-[3px] border-wrong font-display text-lg font-extrabold leading-none text-wrong", tilt)}>済</span>;
}
