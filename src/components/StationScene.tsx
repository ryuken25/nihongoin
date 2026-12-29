"use client";

import { useId, type ReactNode } from "react";

import { Lulu, type LuluScene } from "@/components/Lulu";
import { Scenery, Weather } from "@/components/Scenery";
import { useGuest } from "@/components/GuestProvider";
import { cn } from "@/lib/cn";

const doors = [-1058, -828, -598, -368, -138, 92, 322, 552] as const;
const windows = [-1132, -978, -904, -748, -674, -518, -444, -288, -214, -58, 16, 172, 246, 402, 476, 632] as const;

function Train() {
  return (
    <g className="train-arrive">
      <path d="M-1200 176H716q34 0 52 34l22 58q6 18-10 18H-1200Z" fill="var(--train)" />
      <path d="M-1200 262H789q0 24-19 24H-1200Z" fill="var(--train-shade)" />
      <path d="M-1200 176H716q14 0 25 7H-1200Z" fill="var(--train-shade)" />
      <path d="M-1200 246H782l7 16H-1200Z" fill="var(--c-action)" />
      <path d="M-1200 186H747l5 6H-1200Z" fill="var(--c-action)" />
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
export function StationScene({ lulu, children, className }: { lulu?: LuluScene; children?: ReactNode; className?: string }) {
  const sceneId = `pemandangan${useId().replace(/\W/g, "")}`;
  const world = useGuest().state.settings.world;
  return (
    <div onAnimationEnd={(event) => { if (event.animationName === "train-arrive") document.documentElement.dataset.kereta = "sudah-tiba"; }} className={cn("station-scene relative isolate overflow-hidden bg-[var(--sky)]", className)}>
      {/* Skalanya hanya ikut tinggi, jadi keretanya sama besar di layar sempit maupun lebar. Sisi kiri dan kanan disambung dari gambar yang sama. */}
      <svg aria-hidden viewBox="410 0 1 340" preserveAspectRatio="xMidYMax meet" className="absolute inset-0 -z-10 h-full w-full overflow-visible">
        <rect x="-1200" y="110" width="3220" height="130" fill="var(--sky-low)" />
        <use href={`#${sceneId}`} x="-820" className="samping" /><use href={`#${sceneId}`} x="820" className="samping" />
        <g id={sceneId}><Scenery world={world} /></g>
        <path d="M-1200 150H2020M-1200 162H2020" stroke="var(--platform-side)" strokeWidth="2" fill="none" />
        {[-782, -274, 230, 738, 1246].map((x) => <path key={x} d={`M${x + 38} 286V136h-46v8h38v142Z`} fill="var(--platform-side)" />)}
        <path d="M-1200 278h3220v8h-3220Z" fill="var(--platform-side)" />
        <Train />
        <rect x="-1200" y="284" width="3220" height="56" fill="var(--platform)" />
        <rect x="-1200" y="284" width="3220" height="5" fill="var(--train)" />
        <rect x="-1200" y="298" width="3220" height="13" fill="#f0b400" />
        <path d="M-1200 304.500H2020" stroke="#b98700" strokeWidth="5" strokeDasharray="5 6" fill="none" />
      </svg>
      <Weather world={world} />
      {lulu ? <Lulu scene={lulu} className="absolute bottom-1 right-3 h-32 w-32 sm:right-10 sm:h-40 sm:w-40" /> : null}
      {children}
    </div>
  );
}
