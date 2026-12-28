"use client";

import type { ReactNode } from "react";

import { Lulu, type LuluScene } from "@/components/Lulu";
import { cn } from "@/lib/cn";

const buildings = [
  { x: 0, y: 118, w: 70, h: 110, rows: 4, cols: 3 },
  { x: 78, y: 146, w: 92, h: 82, rows: 3, cols: 4 },
  { x: 182, y: 128, w: 58, h: 100, rows: 5, cols: 2 },
  { x: 560, y: 132, w: 86, h: 96, rows: 3, cols: 4 },
  { x: 656, y: 92, w: 62, h: 136, rows: 5, cols: 2 },
  { x: 728, y: 140, w: 92, h: 88, rows: 3, cols: 4 },
] as const;

const doors = [92, 322, 552] as const;
const windows = [18, 172, 246, 402, 476, 632] as const;

function Train() {
  return (
    <g className="train-arrive">
      <path d="M-40 176H716q34 0 52 34l22 58q6 18-10 18H-40Z" fill="var(--train)" />
      <path d="M-40 262H789q0 24-19 24H-40Z" fill="var(--train-shade)" />
      <path d="M-40 176H716q14 0 25 7H-40Z" fill="var(--train-shade)" />
      <path d="M-40 246H782l7 16H-40Z" fill="var(--c-action)" />
      <path d="M-40 186H747l5 6H-40Z" fill="var(--c-action)" />
      {doors.map((x) => (
        <g key={x}>
          <rect x={x} y="198" width="60" height="82" fill="var(--train-shade)" />
          <rect x={x + 3} y="201" width="26" height="79" fill="var(--train)" />
          <rect x={x + 31} y="201" width="26" height="79" fill="var(--train)" />
          <rect x={x + 8} y="207" width="17" height="33" rx="3" fill="var(--train-window)" />
          <rect x={x + 35} y="207" width="17" height="33" rx="3" fill="var(--train-window)" />
          <path d={`M${x + 3} 246h26v16h-26ZM${x + 31} 246h26v16h-26Z`} fill="var(--c-action)" />
        </g>
      ))}
      {windows.map((x) => (
        <g key={x}>
          <rect x={x} y="203" width="62" height="36" rx="4" fill="var(--train-window)" />
          <path d={`M${x + 8} 239l18-36h12l-18 36Z`} fill="#ffffff" opacity="0.16" />
        </g>
      ))}
      <path d="M714 199h26q8 0 12 8l14 34q2 5-4 5h-48Z" fill="var(--train-window)" />
      <rect x="768" y="250" width="13" height="8" rx="3" fill="#fff3c4" />
    </g>
  );
}

/** Peron dengan kereta berwarna jalur ujian. Hiasan, jadi tidak dibaca pembaca layar. */
export function StationScene({ lulu, mountainShift = 0, children, className }: { lulu: LuluScene; mountainShift?: number; children?: ReactNode; className?: string }) {
  return (
    <div onAnimationEnd={(event) => { if (event.animationName === "train-arrive") document.documentElement.dataset.kereta = "sudah-tiba"; }} className={cn("station-scene relative isolate overflow-hidden bg-[var(--sky)]", className)}>
      <svg aria-hidden viewBox="0 0 820 340" preserveAspectRatio="xMidYMax slice" className="absolute inset-0 -z-10 h-full w-full">
        <rect y="120" width="820" height="120" fill="var(--sky-low)" />
        <g transform={`translate(${mountainShift} 0)`}>
        <path d="M250 228 372 74q22-24 46 0l128 154Z" fill="var(--town)" />
        <path d="m338 117 34-43q22-24 46 0l37 45-20-7-15 14-20-15-18 16-19-15Z" fill="var(--train)" />
        </g>
        <path d="M0 228q80-44 176-26 92-50 190-10 104-34 196 4 130-34 258 10v34H0Z" fill="var(--hill)" />
        {buildings.map((b) => (
          <g key={b.x}>
            <rect x={b.x} y={b.y} width={b.w} height={b.h} fill="var(--town)" />
            {Array.from({ length: b.rows * b.cols }, (_, i) => (
              <rect key={i} x={b.x + 9 + (i % b.cols) * ((b.w - 12) / b.cols)} y={b.y + 12 + Math.floor(i / b.cols) * 21} width="10" height="11" fill="var(--town-window)" opacity={(i * 7 + b.x) % 5 === 0 ? 0.35 : 1} />
            ))}
          </g>
        ))}
        <path d="M0 150H820M0 162H820" stroke="var(--platform-side)" strokeWidth="2" fill="none" />
        <path d="M268 286V136h-46v8h38v142ZM776 228V136h-46v8h38v84Z" fill="var(--platform-side)" />
        <Train />
        <rect y="284" width="820" height="56" fill="var(--platform)" />
        <rect y="284" width="820" height="5" fill="var(--train)" />
        <rect y="298" width="820" height="13" fill="#f0b400" />
        <path d="M0 304.500H820" stroke="#b98700" strokeWidth="5" strokeDasharray="5 6" fill="none" />
      </svg>
      <Lulu scene={lulu} className="absolute bottom-1 right-3 h-32 w-32 sm:right-10 sm:h-40 sm:w-40" />
      {children}
    </div>
  );
}
