"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties, type PointerEvent } from "react";

import { cn } from "@/lib/cn";
import type { WritingCharacter } from "@/lib/goresan";
import { playSound } from "@/lib/sound";
import { matchStroke, smoothPath, smoothPoints, strokeLength, strokePoints, TAP_LENGTH, lengthOf, type StrokeMatch } from "@/lib/stroke-match";

export type Point = [number, number];

export interface WritingResult {
  /** Berapa kali goresannya meleset. */
  misses: number;
  /** Berapa goresan yang diisi lewat tombol contoh. */
  helped: number;
  /** Tulisan tangan pengguna, tiap goresan di kotak 109 x 109. Goresan bantuan kosong. */
  ink: Point[][];
}

interface WritingPadProps {
  character: Pick<WritingCharacter, "char" | "strokes">;
  mode: "demo" | "trace" | "recall";
  /** Untuk demo dipanggil saat animasi selesai (tanpa animasi tidak dipanggil, pengguna lanjut sendiri), untuk mode lain saat goresan terakhir benar. */
  onComplete?: (result: WritingResult) => void;
  /** Dipanggil saat huruf yang sudah selesai ditulis lagi dari awal. */
  onRestart?: () => void;
  className?: string;
}

const INK_WIDTH = 5;
const FINISH_DELAY = 350;
/** Setelah stylus dipakai, sentuhan telapak tangan diabaikan selama ini. */
const PEN_PRIORITY = 3000;

const layout = "flex flex-col items-center gap-2 pendek:flex-row pendek:items-center pendek:gap-5";
const cell = "aspect-square w-full max-w-[max(14rem,min(22rem,calc(100dvh-14rem)))] pendek:w-auto pendek:max-w-none pendek:min-w-0 pendek:flex-[0_1_max(12rem,calc(100dvh-7rem))]";
const side = "flex w-full flex-col items-center pendek:w-auto pendek:min-w-36 pendek:flex-1 pendek:items-start";
const textButton = "min-h-11 px-2 font-bold text-action underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action aria-disabled:cursor-default aria-disabled:opacity-50 pendek:px-0";

/**
 * Kotak tulis satu huruf.
 * demo: hurufnya digambar sendiri goresan demi goresan, bisa diputar ulang.
 * trace: contoh pudar terlihat dan titik mulai ditunjukkan.
 * recall: kotak kosong, bantuan baru muncul kalau diminta atau meleset dua kali.
 * Ganti huruf atau mode dengan memberi `key` baru.
 */
export function WritingPad({ character, mode, onComplete, onRestart, className }: WritingPadProps) {
  return mode === "demo"
    ? <DemoPad character={character} onComplete={onComplete} className={className} />
    : <DrawPad character={character} mode={mode} onComplete={onComplete} onRestart={onRestart} className={className} />;
}

function subscribeMotion(notify: () => void) {
  const query = window.matchMedia("(prefers-reduced-motion: reduce)");
  query.addEventListener("change", notify);
  return () => query.removeEventListener("change", notify);
}

function useReducedMotion(): boolean {
  return useSyncExternalStore(subscribeMotion, () => window.matchMedia("(prefers-reduced-motion: reduce)").matches, () => false);
}

/** Lama menarik satu goresan: goresan panjang lebih lama, tapi tidak pernah lambat. */
function drawTime(d: string): number {
  return Math.round(180 + strokeLength(d) * 6);
}

function CellLines() {
  return (
    <>
      <rect x="0.75" y="0.75" width="107.5" height="107.5" fill="var(--c-surface)" stroke="color-mix(in srgb, var(--c-action) 60%, var(--c-surface))" strokeWidth="1.5" />
      <path d="M54.5 2V107M2 54.5H107" fill="none" stroke="color-mix(in srgb, var(--c-action) 32%, var(--c-surface))" strokeWidth="0.7" strokeDasharray="2.6 2.6" />
    </>
  );
}

function StartDot({ d, number, className }: { d: string; number: number; className?: string }) {
  const [x, y] = strokePoints(d)[0]!;
  return (
    <g className={className}>
      <circle cx={x} cy={y} r="5" fill="var(--c-action)" stroke="var(--c-surface)" strokeWidth="1" />
      <text x={x} y={y} dy="0.36em" textAnchor="middle" fontSize={number > 9 ? 5.6 : 6.8} fontWeight="800" fill="var(--c-action-contrast)" className="font-display">{number}</text>
    </g>
  );
}

/** Cari tempat nomor di dekat awal goresan yang tidak menimpa goresan atau nomor lain. */
function placeNumbers(strokes: readonly string[]): Point[] {
  const drawn = strokes.flatMap((d) => strokePoints(d));
  const placed: Point[] = [];
  for (const d of strokes) {
    const points = strokePoints(d);
    const [x, y] = points[0]!;
    const back = Math.atan2(y - points[3]![1], x - points[3]![0]);
    let best: Point = [x, y];
    let bestScore = -Infinity;
    for (const radius of [6.5, 8.5]) {
      for (let turn = 0; turn < 12; turn += 1) {
        const angle = back + (turn * Math.PI) / 6;
        const spot: Point = [x + Math.cos(angle) * radius, y + Math.sin(angle) * radius];
        if (spot[0] < 5 || spot[0] > 104 || spot[1] < 5.5 || spot[1] > 103.5) continue;
        const away = (list: readonly Point[], enough: number) =>
          Math.min(enough, ...list.map((point) => Math.hypot(point[0] - spot[0], point[1] - spot[1])));
        const score = away(drawn, 7) + 1.5 * away(placed, 7.5) - radius * 0.25 - Math.min(turn, 12 - turn) * 0.1;
        if (score > bestScore) {
          best = spot;
          bestScore = score;
        }
      }
    }
    placed.push(best);
  }
  return placed;
}

/** Jadwal demo: huruf bergoresan banyak dipercepat supaya tidak lewat dari sekitar delapan detik. */
function planDemo(strokes: readonly string[]) {
  const pause = strokes.length > 8 ? 90 : 160;
  const times = strokes.map(drawTime);
  const pace = Math.min(1, 7500 / times.reduce((sum, time) => sum + time + pause, 0));
  const steps: { d: string; start: number; time: number }[] = [];
  let start = 250;
  strokes.forEach((d, index) => {
    const time = times[index]!;
    steps.push({ d, start: Math.round(start), time: Math.round(time * pace) });
    start += (time + pause) * pace;
  });
  return { steps, total: Math.round(start) };
}

function DemoPad({ character, onComplete, className }: Omit<WritingPadProps, "mode" | "onRestart">) {
  const { char, strokes } = character;
  const reduced = useReducedMotion();
  const [run, setRun] = useState(0);
  const finished = useRef(false);
  const latest = useRef(onComplete);
  useEffect(() => { latest.current = onComplete; });

  const { steps, total } = useMemo(() => planDemo(strokes), [strokes]);
  const numbers = useMemo(() => placeNumbers(strokes), [strokes]);

  useEffect(() => {
    if (finished.current || reduced) return;
    const timer = window.setTimeout(() => {
      finished.current = true;
      latest.current?.({ misses: 0, helped: 0, ink: [] });
    }, total + 150);
    return () => window.clearTimeout(timer);
  }, [reduced, run, total]);

  return (
    <div className={cn(layout, className)}>
      <svg viewBox="0 0 109 109" role="img" aria-label={`Cara menulis ${char}, ${strokes.length} goresan`} data-kotak-tulis="demo" className={cn(cell, "text-ink")}>
        <CellLines />
        <g fill="none" stroke="currentColor" strokeWidth={INK_WIDTH} strokeLinecap="round" strokeLinejoin="round">
          <g opacity="0.12">{strokes.map((d, index) => <path key={index} d={d} />)}</g>
          <g key={run}>
            {steps.map(({ d, start, time }, index) => (
              <path key={index} d={d} pathLength={reduced ? undefined : 1} className={reduced ? undefined : "goresan-tarik"} style={{ "--lama": `${time}ms`, "--tunda": `${start}ms` } as CSSProperties} />
            ))}
          </g>
        </g>
        <g key={`nomor-${run}`} fontSize={strokes.length > 12 ? 6 : 7.5} fontWeight="800" textAnchor="middle" fill="var(--c-action)" stroke="var(--c-surface)" strokeWidth="2" strokeLinejoin="round" paintOrder="stroke" className="font-display">
          {numbers.map(([x, y], index) => (
            <text key={index} x={x} y={y} dy="0.36em" className="goresan-nomor" style={{ "--tunda": `${Math.max(0, steps[index]!.start - 60)}ms` } as CSSProperties}>{index + 1}</text>
          ))}
        </g>
      </svg>
      <div className={side}>
        <p className="flex min-h-12 items-center text-center pendek:text-left">{strokes.length} goresan</p>
        <div className="flex min-h-11">
          {reduced ? null : <button type="button" onClick={() => setRun((value) => value + 1)} className={textButton}>Putar lagi</button>}
        </div>
      </div>
    </div>
  );
}

interface Progress {
  /** Satu isi untuk tiap goresan yang sudah benar, kosong kalau diisi lewat contoh. */
  ink: Point[][];
  misses: number;
  /** Meleset berturut-turut di goresan yang sekarang. */
  missesHere: number;
  helped: number;
  message: string;
  /** Naik tiap ada pesan, supaya pesan yang sama tetap dibacakan lagi. */
  turn: number;
  /** Coretan terakhir yang sedang memudar. */
  ghost: { d: string; wrong: boolean } | null;
  hint: boolean;
}

const FRESH: Progress = { ink: [], misses: 0, missesHere: 0, helped: 0, message: "", turn: 0, ghost: null, hint: false };

function messageFor(match: StrokeMatch, index: number): string {
  if (match.kind === "reversed") return "Arahnya kebalik, mulai dari titiknya.";
  if (match.kind === "wrong-order") return `Itu goresan ke-${match.stroke}. Sekarang goresan ke-${index + 1}.`;
  if (match.kind === "too-short") return "Goresannya kependekan.";
  return "Belum pas, coba lagi.";
}

interface Drawing {
  pointerId: number;
  type: string;
  points: Point[];
  /** Dibaca ulang tiap gerakan, karena kotaknya bisa tergulir atau berubah ukuran di tengah goresan. */
  toCell: DOMMatrix;
  frame: number;
}

function DrawPad({ character, mode, onComplete, onRestart, className }: Omit<WritingPadProps, "mode"> & { mode: "trace" | "recall" }) {
  const { char, strokes } = character;
  const [progress, setProgress] = useState<Progress>(FRESH);
  const { ink, message, ghost, hint, turn } = progress;
  const index = ink.length;
  const count = strokes.length;
  const complete = index >= count;
  const current = strokes[index];

  const livePath = useRef<SVGPathElement>(null);
  const drawing = useRef<Drawing | null>(null);
  const lastPen = useRef(-Infinity);
  const finished = useRef(false);
  const latest = useRef(onComplete);
  useEffect(() => { latest.current = onComplete; });

  useEffect(() => {
    if (!complete || finished.current) return;
    const timer = window.setTimeout(() => {
      finished.current = true;
      latest.current?.({ misses: progress.misses, helped: progress.helped, ink: progress.ink });
    }, FINISH_DELAY);
    return () => window.clearTimeout(timer);
  }, [complete, progress.helped, progress.ink, progress.misses]);

  useEffect(() => () => {
    if (drawing.current) cancelAnimationFrame(drawing.current.frame);
  }, []);

  function show(points: Point[]) {
    livePath.current?.setAttribute("d", points.length > 0 ? smoothPath(points) : "");
  }

  function drop() {
    if (drawing.current) cancelAnimationFrame(drawing.current.frame);
    drawing.current = null;
    show([]);
  }

  function pointAt(event: { clientX: number; clientY: number }, toCell: DOMMatrix): Point {
    const { x, y } = new DOMPoint(event.clientX, event.clientY).matrixTransform(toCell);
    return [Math.min(109, Math.max(0, x)), Math.min(109, Math.max(0, y))];
  }

  function start(event: PointerEvent<SVGSVGElement>) {
    if (complete || event.button !== 0) return;
    const pen = event.pointerType === "pen";
    if (pen) lastPen.current = event.timeStamp;
    else if (event.pointerType === "touch" && event.timeStamp - lastPen.current < PEN_PRIORITY) return;
    // Satu jari saja. Stylus boleh mengambil alih dari telapak tangan yang menempel lebih dulu.
    if (drawing.current && !(pen && drawing.current.type === "touch")) return;
    const matrix = event.currentTarget.getScreenCTM();
    if (!matrix) return;
    drop();
    event.preventDefault();
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Jarinya sudah terangkat duluan. Goresannya tetap berakhir lewat pointerup.
    }
    const toCell = matrix.inverse();
    const points = [pointAt(event, toCell)];
    drawing.current = { pointerId: event.pointerId, type: event.pointerType, points, toCell, frame: 0 };
    show(points);
  }

  function move(event: PointerEvent<SVGSVGElement>) {
    const active = drawing.current;
    if (!active || active.pointerId !== event.pointerId) return;
    if (active.type === "pen") lastPen.current = event.timeStamp;
    active.toCell = event.currentTarget.getScreenCTM()?.inverse() ?? active.toCell;
    const coalesced = event.nativeEvent.getCoalescedEvents?.() ?? [];
    for (const item of coalesced.length > 0 ? coalesced : [event.nativeEvent]) {
      const point = pointAt(item, active.toCell);
      const last = active.points[active.points.length - 1]!;
      if (Math.hypot(point[0] - last[0], point[1] - last[1]) >= 0.4) active.points.push(point);
    }
    if (!active.frame) {
      active.frame = requestAnimationFrame(() => {
        active.frame = 0;
        if (drawing.current === active) show(active.points);
      });
    }
  }

  function finish(event: PointerEvent<SVGSVGElement>) {
    const active = drawing.current;
    if (!active || active.pointerId !== event.pointerId) return;
    if (active.type === "pen") lastPen.current = event.timeStamp;
    const { points } = active;
    points.push(pointAt(event, event.currentTarget.getScreenCTM()?.inverse() ?? active.toCell));
    drop();
    if (complete) return;

    const match = matchStroke(points, strokes, index, mode);
    const trail = { d: smoothPath(points), wrong: match.kind !== "ok" };
    if (match.kind === "ok") {
      playSound("place");
      const written = smoothPoints(points).map(([x, y]): Point => [Math.round(x * 10) / 10, Math.round(y * 10) / 10]);
      setProgress((before) => ({ ...before, ink: [...before.ink, written], missesHere: 0, message: "", turn: before.turn + 1, ghost: trail, hint: false }));
      return;
    }
    // Sentuhan sekilas tidak dihitung meleset.
    const tapped = lengthOf(points) < TAP_LENGTH;
    setProgress((before) => {
      const missesHere = before.missesHere + (tapped ? 0 : 1);
      return {
        ...before,
        misses: before.misses + (tapped ? 0 : 1),
        missesHere,
        message: messageFor(match, index),
        turn: before.turn + 1,
        ghost: trail,
        hint: !tapped && missesHere % 2 === 0,
      };
    });
  }

  function cancel(event: PointerEvent<SVGSVGElement>) {
    if (drawing.current?.pointerId === event.pointerId) drop();
  }

  function help() {
    if (complete) return;
    drop();
    playSound("place");
    setProgress((before) => before.ink.length >= count ? before : {
      ...before,
      ink: [...before.ink, []],
      helped: before.helped + 1,
      missesHere: 0,
      message: "",
      turn: before.turn + 1,
      ghost: null,
      hint: false,
    });
  }

  function restart() {
    drop();
    // Di mode ingatan, yang tadi meleset tetap dihitung supaya hurufnya masih muncul di daftar ulangan.
    setProgress((before) => ({ ...FRESH, turn: before.turn + 1, ...(mode === "recall" ? { misses: before.misses, helped: before.helped } : {}) }));
    if (finished.current) {
      finished.current = false;
      onRestart?.();
    }
  }

  const step = complete ? "Selesai" : `Goresan ${index + 1} dari ${count}`;
  // Di mode ingatan, hurufnya jawaban, jadi tidak disebut sebelum selesai.
  const name = mode === "recall" && !complete ? "Kotak tulis" : `Kotak tulis ${char}`;

  return (
    <div className={cn(layout, className)}>
      <svg
        viewBox="0 0 109 109"
        role="img"
        aria-label={`${name}, ${complete ? "selesai" : `goresan ${index + 1} dari ${count}`}`}
        data-kotak-tulis={mode}
        className={cn(cell, "kotak-tulis text-ink", !complete && "cursor-crosshair")}
        onPointerDown={start}
        onPointerMove={move}
        onPointerUp={finish}
        onPointerCancel={cancel}
        onLostPointerCapture={cancel}
      >
        <CellLines />
        <g fill="none" stroke="currentColor" strokeWidth={INK_WIDTH} strokeLinecap="round" strokeLinejoin="round">
          {mode === "trace" ? <g opacity="0.12">{strokes.map((d, position) => position >= index ? <path key={position} d={d} /> : null)}</g> : null}
          {mode === "trace" && current ? <path d={current} stroke="color-mix(in srgb, var(--c-action) 42%, var(--c-surface))" /> : null}
          {ink.map((written, position) => (
            <path
              key={position}
              d={strokes[position]}
              data-goresan-jadi
              pathLength={written.length === 0 ? 1 : undefined}
              className={written.length === 0 ? "goresan-tarik" : "goresan-jadi"}
              style={written.length === 0 ? { "--lama": `${drawTime(strokes[position]!)}ms` } as CSSProperties : undefined}
            />
          ))}
          {hint && current ? (
            <g key={`bantu-${turn}`} className="goresan-bantu">
              <path d={current} pathLength={1} stroke="var(--c-action)" className="goresan-tarik" style={{ "--lama": `${drawTime(current)}ms` } as CSSProperties} />
            </g>
          ) : null}
        </g>
        {current && (mode === "trace" || hint) ? <StartDot key={mode === "trace" ? index : turn} d={current} number={index + 1} className={mode === "trace" ? undefined : "goresan-bantu"} /> : null}
        <g fill="none" strokeWidth={INK_WIDTH} strokeLinecap="round" strokeLinejoin="round">
          {ghost ? <path key={turn} d={ghost.d} stroke={ghost.wrong ? "var(--c-wrong)" : "currentColor"} className="goresan-hilang" style={{ "--lama": ghost.wrong ? "550ms" : "160ms" } as CSSProperties} /> : null}
          <path ref={livePath} stroke="currentColor" />
        </g>
      </svg>
      <div className={side}>
        <p role="status" className={cn("flex min-h-12 items-center text-center text-balance pendek:text-left", message && "font-bold")}>
          <span>{message || step}{turn % 2 === 1 ? "\u00a0" : ""}</span>
        </p>
        <div className="flex flex-wrap justify-center gap-x-4 pendek:flex-col pendek:items-start">
          <button type="button" aria-disabled={complete || undefined} onClick={help} className={textButton}>Kasih contoh</button>
          <button type="button" onClick={restart} className={textButton}>Ulangi huruf ini</button>
        </div>
      </div>
    </div>
  );
}

/** Tulisan tangan yang sudah jadi, untuk halaman hasil. */
export function HandwrittenInk({ ink, className }: { ink: Point[][]; className?: string }) {
  return (
    <svg viewBox="0 0 109 109" aria-hidden="true" className={cn("text-ink", className)} fill="none" stroke="currentColor" strokeWidth={INK_WIDTH} strokeLinecap="round" strokeLinejoin="round">
      {ink.map((stroke, index) => stroke.length > 0 ? <path key={index} d={smoothPath(stroke)} /> : null)}
    </svg>
  );
}
