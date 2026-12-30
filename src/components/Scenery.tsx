import type { ReactNode } from "react";

import type { WorldId } from "@/config/worlds";

/* Pemandangan tiap dunia, digambar di kotak 820 x 340. Cakrawalanya di y 228, di depannya nanti ada kereta dan peron. */

const far = "var(--gunung)";
const hill = "var(--bukit)";
const white = "var(--putih)";
const roof = "var(--atap)";
const roof2 = "var(--atap2)";
const win = "var(--town-window)";

function Cloud({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return <path transform={`translate(${x} ${y}) scale(${s})`} d="M0 24q-14 0-14-11T1 2Q7-12 24-10 34-22 50-14 66-18 70-3 88-4 88 11q0 13-15 13Z" fill="var(--awan)" />;
}

function House({ x, y, w = 58, tall = 34 }: { x: number; y: number; w?: number; tall?: number }) {
  return (
    <g>
      <rect x={x} y={y - tall} width={w} height={tall} fill="var(--dinding)" />
      <path d={`M${x - 7} ${y - tall + 2}l12-17h${w - 10}l12 17Z`} fill={roof} />
      <path className="salju" d={`M${x - 4} ${y - tall - 3}l9-14h${w - 10}l9 14Z`} fill="#fff" />
      <rect x={x + 8} y={y - tall + 10} width="13" height="12" fill={win} /><rect x={x + w - 21} y={y - tall + 10} width="13" height="12" fill={win} />
    </g>
  );
}

function Blossom({ x, y, s = 1, flip = false }: { x: number; y: number; s?: number; flip?: boolean }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${flip ? -s : s} ${s})`}>
      <path d="M-8 0Q0-44-6-82l10-4Q6-60 14-52l22-22 6 5Q16-42 12-32q-3 16 4 32Z" fill="var(--kayu2)" />
      <path d="M-66-84q-14-22 12-32 4-26 32-22 16-22 42-8 26-10 36 14 28 2 22 26 14 18-8 28-10 16-32 8-18 16-40 4-24 14-38-4-22 2-26-14Z" fill="var(--daun)" />
      <path d="M-44-96q2-14 16-14M-6-118q12-8 22 2M30-92q14 0 18-12M-20-82q10 8 22 2" stroke="var(--daun2)" strokeWidth="4" fill="none" strokeLinecap="round" opacity=".55" />
    </g>
  );
}

function Pine({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path d="M-4 0h8v-14h-8Z" fill="var(--kayu2)" />
      <path d="M0-104 20-70h-9l17 28H17l19 30h-72l19-30h-11l17-28h-9Z" fill="var(--daun2)" />
      <path d="M0-104 20-70q-8 6-14 0-6 7-12 0-6 5-14 0ZM11-70l17 28q-9 6-16 0-6 6-12 0-6 7-12 0-8 5-16 0l17-28q10 8 22 0Z" fill="#fff" />
    </g>
  );
}

function Tower({ x, w, h, cols, rows, fill = far, seed = 1 }: { x: number; w: number; h: number; cols: number; rows: number; fill?: string; seed?: number }) {
  return (
    <g>
      <rect x={x} y={228 - h} width={w} height={h} fill={fill} />
      {Array.from({ length: cols * rows }, (_, i) => (i * 7 + seed) % 5 < 2 ? null : <rect key={i} x={x + 7 + (i % cols) * ((w - 8) / cols)} y={228 - h + 10 + Math.floor(i / cols) * 15} width={(w - 8) / cols - 6} height="8" fill="var(--lampu)" opacity={(i * 3 + seed) % 4 === 0 ? 0.45 : 0.9} />)}
    </g>
  );
}

const LAYERS: Record<WorldId, ReactNode> = {
  langit: (
    <g>
      <circle className="matahari" cx="706" cy="46" r="24" fill="var(--matahari)" />
      <Cloud x={60} y={52} /><Cloud x={560} y={92} s={0.8} /><Cloud x={300} y={34} s={0.62} />
      <path d="M250 228 384 66q18-18 36 0l138 162Z" fill={far} /><path d="m340 119 44-53q18-18 36 0l45 53-19-8-15 16-20-17-18 18-19-17-16 14Z" fill={white} />
      <path d="M0 182h820v50H0Z" fill="var(--laut)" /><path d="M40 196h50M130 206h34M640 194h44M736 206h40M590 210h26" stroke={white} strokeWidth="2.500" opacity=".7" strokeLinecap="round" />
      <path d="M92 186h34l-7 9h-20ZM108 184v-26l15 24ZM105 184v-20l-10 18Z" fill={white} />
      <path d="M150 232q110-46 230-30 130-26 270 30Z" fill={hill} />
      <House x={236} y={226} /><House x={322} y={222} w={48} tall={30} /><House x={478} y={224} w={66} tall={36} />
    </g>
  ),
  sakura: (
    <g>
      <circle className="matahari" cx="640" cy="50" r="22" fill="var(--matahari)" />
      <Cloud x={90} y={58} s={0.8} /><Cloud x={520} y={74} s={0.7} />
      <path d="M0 214q110-70 230-34 120-50 250-6 150-46 340 16v42H0Z" fill={far} />
      <g transform="translate(396 0)">
        <path d="M-74 228l12-40H62l12 40Z" fill="var(--dinding2)" /><path d="M-66 206H66M-70 218H70M-40 188v18M0 206v12M36 188v18M-20 218v10M24 218v10" stroke={far} strokeWidth="2" />
        <rect x="-46" y="152" width="92" height="38" fill="var(--dinding)" /><path d="M-66 156q14-4 24-22h84q10 18 24 22v5H-66Z" fill={roof} /><rect x="-32" y="108" width="64" height="28" fill="var(--dinding)" /><path d="M-50 112q12-4 20-19h60q8 15 20 19v5H-50Z" fill={roof} /><rect x="-20" y="72" width="40" height="22" fill="var(--dinding)" /><path d="M-36 77q12-5 18-22h36q6 17 18 22v4H-36Z" fill={roof2} />
        <path d="M-17 55q-6-6-2-12M17 55q6-6 2-12" stroke="var(--lampu)" strokeWidth="4" fill="none" strokeLinecap="round" />
        <g fill={roof2}><rect x="-32" y="166" width="10" height="12" /><rect x="-5" y="166" width="10" height="12" /><rect x="22" y="166" width="10" height="12" /><rect x="-18" y="119" width="9" height="10" /><rect x="9" y="119" width="9" height="10" /></g>
      </g>
      <path d="M0 232q90-26 200-14 210-14 330 2 140-16 290 12Z" fill={hill} />
      <Blossom x={92} y={232} s={1.2} /><Blossom x={250} y={232} s={0.78} flip /><Blossom x={566} y={232} s={0.86} /><Blossom x={742} y={234} s={1.28} flip />
    </g>
  ),
  matsuri: (
    <g>
      <circle className="matahari" cx="410" cy="150" r="78" fill="var(--matahari)" />
      <path d="M0 210q130-76 270-30 130-40 270 0 150-54 280 18v34H0Z" fill={far} />
      <g fill="var(--merah)"><path d="M346 104q64 14 128 0l4 13q-68 12-136 0Z" /><path d="M356 134h108v9H356Z" /><path d="M366 116h13l-4 114h-14ZM441 116h13l5 114h-14Z" /><path d="M404 117h12v18h-12Z" /></g><path d="M342 99q68 14 136 0l2 7q-70 13-140 0Z" fill="var(--tinta)" />
      <path d="M0 232q140-32 300-14 200-16 520 12v4H0Z" fill={hill} />
      <House x={70} y={228} w={70} tall={38} /><House x={176} y={228} /><House x={590} y={228} w={66} tall={36} /><House x={690} y={228} w={72} tall={42} />
      {[["M-10 34Q130 96 270 44", [[34, 53], [78, 66], [126, 72], [174, 68], [222, 59]]], ["M560 40Q700 100 840 36", [[604, 58], [650, 69], [700, 74], [750, 69], [796, 56]]]].map(([d, points]) => (
        <g key={d as string}><path d={d as string} stroke="var(--tinta)" strokeWidth="2" fill="none" />{(points as number[][]).map(([x, y], i) => <g key={x} className="lampion" style={{ animationDelay: `${i * -0.7}s`, transformOrigin: `${x}px ${y}px` }}><rect x={x! - 9} y={y! + 3} width="18" height="23" rx="9" fill={i % 2 ? white : "var(--merah)"} /><path d={`M${x! - 9} ${y! + 11}h18M${x! - 9} ${y! + 18}h18`} stroke={i % 2 ? "var(--merah)" : white} strokeWidth="1.500" opacity=".7" /><path d={`M${x! - 5} ${y! + 2.500}h10M${x! - 5} ${y! + 26.500}h10M${x} ${y! - 3}v6`} stroke="var(--tinta)" strokeWidth="2.600" /></g>)}</g>
      ))}
    </g>
  ),
  momiji: (
    <g>
      <circle className="matahari" cx="130" cy="58" r="22" fill="var(--matahari)" />
      <Cloud x={330} y={48} s={0.8} /><Cloud x={640} y={80} s={0.7} />
      <path d="M0 200 150 96l120 90 140-116 170 122 110-70 130 80v40H0Z" fill={far} />
      <path d="M0 232q60-60 180-46 90-40 210 0 130-44 230 4 110-28 200 14v28H0Z" fill={hill} />
      <g transform="translate(580 0)">
        {Array.from({ length: 4 }, (_, i) => <g key={i} transform={`translate(0 ${200 - i * 34}) scale(${1 - i * 0.12} 1)`}><rect x="-32" y="-6" width="64" height="36" fill="var(--dinding)" /><path d="M-30-6v36M-10-6v36M10-6v36M30-6v36" stroke="var(--merah)" strokeWidth="4" /><path d="M-62-4q18-3 28-17h68q10 14 28 17v5H-62Z" fill={roof} /></g>)}
        <path d="M0 78V40M-6 72h12M-5 64H5M-4 56h8" stroke={roof2} strokeWidth="3.500" />
      </g>
      <g>{[[36, 226, 1.1], [120, 230, 0.8], [250, 228, 0.95], [470, 230, 0.8], [688, 230, 1], [786, 228, 1.150]].map(([x, y, s], i) => <g key={x} transform={`translate(${x} ${y}) scale(${s})`}><path d="M-4 0q2-20-1-36h10q-2 18 1 36Z" fill="var(--kayu2)" /><path d="M-34-28q-12-16 6-26 2-20 22-18 14-14 28 0 20 0 18 18 14 12 0 26-10 10-22 4-12 10-26 2-16 6-26-6Z" fill={i % 3 === 1 ? "var(--lampu)" : i % 3 ? "var(--daun2)" : "var(--daun)"} /></g>)}</g>
    </g>
  ),
  yuki: (
    <g>
      <circle className="matahari" cx="690" cy="54" r="20" fill="var(--matahari)" />
      <path d="M-20 214 130 84l92 78 128-120 160 132 90-72 240 118v20H-20Z" fill={far} /><path d="m78 129 52-45 42 36-16 2-12 14-16-14-14 12-14-10ZM292 97l58-55 66 54-20-1-14 16-18-16-18 17-18-14-16 8ZM556 137l44-35 60 30-20 3-14 13-16-13-16 11-16-10Z" fill="#fff" />
      <path d="M0 206q160-38 330-12 220-30 490 10v30H0Z" fill={hill} />
      <g transform="translate(410 0)"><rect x="-58" y="180" width="116" height="48" fill="var(--kayu)" /><path d="M-84 190 0 104l84 86-10 8L0 124l-74 74Z" fill="#fff" /><path d="M-70 190 0 122l70 68Z" fill="var(--kayu2)" /><rect x="-26" y="154" width="22" height="18" fill="var(--lampu)" /><rect x="6" y="154" width="22" height="18" fill="var(--lampu)" /><rect x="-46" y="198" width="24" height="20" fill="var(--lampu)" /><rect x="24" y="198" width="24" height="20" fill="var(--lampu)" /><rect x="-12" y="196" width="24" height="32" fill="var(--kayu2)" /></g>
      <Pine x={60} y={232} s={1.150} /><Pine x={140} y={230} s={0.8} /><Pine x={238} y={232} s={0.95} /><Pine x={560} y={230} s={0.8} /><Pine x={650} y={232} s={1.120} /><Pine x={764} y={232} s={0.9} />
    </g>
  ),
  neon: (
    <g>
      <g className="matahari"><circle cx="150" cy="62" r="30" fill="#ffe9b0" /><circle cx="140" cy="56" r="5" fill="#f3d58c" /><circle cx="160" cy="72" r="7" fill="#f3d58c" /></g>
      <g fill="#fff">{[[40, 30], [90, 94], [230, 28], [280, 74], [520, 26], [600, 60], [760, 34], [700, 88]].map(([x, y]) => <circle key={x} className="bintang" cx={x} cy={y} r="2" />)}</g>
      <Tower x={-6} w={74} h={96} cols={4} rows={6} seed={2} /><Tower x={76} w={52} h={64} cols={3} rows={4} seed={4} /><Tower x={214} w={64} h={134} cols={3} rows={8} seed={3} /><Tower x={286} w={82} h={92} cols={4} rows={6} seed={1} /><Tower x={544} w={56} h={150} cols={3} rows={9} seed={5} /><Tower x={608} w={86} h={104} cols={4} rows={6} seed={3} /><Tower x={742} w={86} h={132} cols={4} rows={8} seed={2} />
      <g stroke="var(--merah)" fill="none"><path d="M456 30v26M456 56q-8 90-42 172M456 56q8 90 42 172" strokeWidth="7" /><path d="M448 96h16M441 132h30M430 172h52" strokeWidth="6" /><path d="m445 134 28 36M467 134l-30 38M428 176l46 50M484 176l-46 50" strokeWidth="2.600" /></g><rect x="438" y="126" width="36" height="11" rx="2" fill={white} />
      <Tower x={134} w={74} h={82} cols={3} rows={5} fill={hill} seed={2} /><Tower x={352} w={56} h={56} cols={3} rows={3} fill={hill} seed={1} /><Tower x={504} w={48} h={70} cols={2} rows={4} fill={hill} seed={4} /><Tower x={690} w={62} h={72} cols={3} rows={4} fill={hill} seed={1} />
      <g><rect x="186" y="150" width="17" height="56" rx="3" fill="#ff5fa2" /><rect x="528" y="162" width="16" height="46" rx="3" fill="#35d0c0" /><rect x="700" y="160" width="17" height="50" rx="3" fill="var(--lampu)" /></g>
      <path d="M0 226h820v8H0Z" fill={roof2} />
    </g>
  ),
};

export function Scenery({ world }: { world: WorldId }) {
  return LAYERS[world];
}

const WEATHER: Partial<Record<WorldId, string>> = { sakura: "kelopak", momiji: "daun", yuki: "serpih" };

/** Kelopak, daun, atau salju yang jatuh pelan. Hiasan saja, dan diam kalau geraknya dimatikan. */
export function Weather({ world, count = 9 }: { world: WorldId; count?: number }) {
  const kind = WEATHER[world];
  if (!kind) return null;
  return (
    <div aria-hidden className="cuaca pointer-events-none absolute inset-0 overflow-hidden">
      {Array.from({ length: count }, (_, i) => (
        <i key={i} className={kind} style={{ left: `${(i * 37 + 6) % 100}%`, animationDelay: `${-((i * 53) % 90) / 10}s`, animationDuration: `${8 + ((i * 29) % 50) / 10}s`, scale: `${0.7 + ((i * 17) % 7) / 10}` }} />
      ))}
    </div>
  );
}
