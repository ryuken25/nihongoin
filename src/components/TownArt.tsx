import type { ReactNode } from "react";

import { cn } from "@/lib/cn";

/**
 * Bangunan di kota Nihongoin. Semua digambar di kotak 240 x 170 dengan tanah mulai di y 146.
 * Warnanya dari variabel tema, jadi satu gambar dipakai di semua tema, siang dan malam.
 * --kaca warna jendela: gelap kalau tempatnya belum selesai, kuning lampu kalau sudah.
 */
export type Place = "asrama" | "konbini" | "pasar" | "stasiun" | "kafe" | "toko-buku" | "sekolah" | "perpustakaan" | "radio" | "shodo" | "balai";

const K = "var(--kaca)";
const wall = "var(--dinding)";
const wall2 = "var(--dinding2)";
const roof = "var(--atap)";
const roof2 = "var(--atap2)";
const wood = "var(--kayu)";
const wood2 = "var(--kayu2)";
const lamp = "var(--lampu)";
const leaf = "var(--daun)";
const leaf2 = "var(--daun2)";
const red = "var(--merah)";
const white = "var(--putih)";
const dark = "var(--tinta)";

function Panes({ x, y, w, h, cols = 2, rows = 1, frame = wood }: { x: number; y: number; w: number; h: number; cols?: number; rows?: number; frame?: string }) {
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx="2" fill={frame} />
      {Array.from({ length: cols * rows }, (_, i) => {
        const cw = (w - 4 - (cols - 1) * 2.5) / cols;
        const ch = (h - 4 - (rows - 1) * 2.5) / rows;
        return <rect key={i} x={x + 2 + (i % cols) * (cw + 2.5)} y={y + 2 + Math.floor(i / cols) * (ch + 2.5)} width={cw} height={ch} fill={K} />;
      })}
    </g>
  );
}

/** Kanopi bergaris dengan tepi lengkung. */
function Awning({ x, y, w, h = 16, n = 8, a = red, b = white }: { x: number; y: number; w: number; h?: number; n?: number; a?: string; b?: string }) {
  const s = w / n;
  return (
    <g>
      {Array.from({ length: n }, (_, i) => (
        <path key={i} d={`M${x + i * s} ${y}h${s}v${h}a${s / 2} ${s / 2} 0 0 1-${s} 0Z`} fill={i % 2 ? b : a} />
      ))}
    </g>
  );
}

function Sign({ x, y, w, h = 18, text, size = 12, fill = wood, color = white }: { x: number; y: number; w: number; h?: number; text: string; size?: number; fill?: string; color?: string }) {
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx="2.5" fill={fill} />
      <text x={x + w / 2} y={y + h / 2 + size * 0.36} textAnchor="middle" fontSize={size} fill={color} className="papan-toko">{text}</text>
    </g>
  );
}

/** Atap genteng dengan sudut melengkung ke atas. Salju ikut tampil di tema salju. */
function TileRoof({ x, y, w, h = 26 }: { x: number; y: number; w: number; h?: number }) {
  const l = x - 10;
  const r = x + w + 10;
  return (
    <g>
      <path d={`M${x + 14} ${y - h}H${x + w - 14}Q${x + w - 2} ${y - 8} ${r} ${y - 3}V${y + 3}H${l}V${y - 3}Q${x + 2} ${y - 8} ${x + 14} ${y - h}Z`} fill={roof} />
      <path d={`M${x + 11} ${y - h - 3}H${x + w - 11}V${y - h + 3}H${x + 11}ZM${l} ${y - 1}H${r}V${y + 4}H${l}Z`} fill={roof2} />
      <path d={`M${x + 11} ${y - h + 11}H${x + w - 11}M${x + 4} ${y - h + 18}H${x + w - 4}`} stroke={roof2} strokeWidth="1.6" fill="none" />
      <path className="salju" d={`M${x + 8} ${y - h - 5}Q${x + w / 2} ${y - h - 11} ${x + w - 8} ${y - h - 5}Q${x + w - 4} ${y - 14} ${x + w + 1} ${y - 9}q-9 5-17 0t-18 1-20-2-19 2-20-1-18 1-16-2-14 2Q${x + 5} ${y - 14} ${x + 8} ${y - h - 5}Z`} fill="#fff" />
    </g>
  );
}

function Lantern({ x, y }: { x: number; y: number }) {
  return (
    <g>
      <path d={`M${x} ${y - 6}v6`} stroke={dark} strokeWidth="1.4" />
      <rect x={x - 6} y={y} width="12" height="15" rx="6" fill={red} />
      <path d={`M${x - 6} ${y + 5}h12M${x - 6} ${y + 10}h12`} stroke={white} strokeWidth="1" opacity=".6" />
      <path d={`M${x - 3} ${y - .5}h6M${x - 3} ${y + 15.500}h6`} stroke={dark} strokeWidth="2" />
    </g>
  );
}

function Bush({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return <g transform={`translate(${x} ${y}) scale(${s})`}><path d="M-14 0q-4-9 4-12 1-9 10-8 9-2 10 7 9 3 5 13Z" fill={leaf} /><path d="M-5-3q1-6 6-6M5-10q4 0 5 4" stroke={leaf2} strokeWidth="1.8" fill="none" strokeLinecap="round" /></g>;
}

function Tree({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path d="M-3 0q2-20 0-36h6q-2 18 1 36Z" fill={wood2} />
      <path d="M-22-30q-9-12 3-20 1-14 15-13 8-10 18-1 13 0 11 13 10 8 1 19-6 8-15 4-8 8-17 2-10 4-16-4Z" fill={leaf} />
      <path d="M-12-42q2-9 10-8M4-34q8 2 10-6" stroke={leaf2} strokeWidth="2.6" fill="none" strokeLinecap="round" />
    </g>
  );
}

const ART: Record<Place, ReactNode> = {
  asrama: (
    <g>
      <rect x="52" y="52" width="128" height="94" fill={wall} />
      <rect x="52" y="97" width="128" height="5" fill={wood} />
      <TileRoof x={52} y={52} w={128} h={24} />
      <Panes x={66} y={64} w={30} h={26} /><Panes x={136} y={64} w={30} h={26} />
      <path d="M62 97v-9h108v9M74 88v9M86 88v9M98 88v9M110 88v9M122 88v9M134 88v9M146 88v9M158 88v9" stroke={wood} strokeWidth="2" fill="none" />
      <rect x="108" y="62" width="18" height="35" fill={wood2} /><rect x="111" y="66" width="12" height="13" fill={K} />
      <rect x="66" y="110" width="22" height="36" fill={wood2} /><rect x="70" y="115" width="14" height="14" fill={K} />
      <Panes x={98} y={112} w={34} h={24} cols={3} />
      <rect x="140" y="110" width="28" height="18" rx="2" fill={red} /><path d="M144 116h20M144 122h20M154 110v18" stroke={white} strokeWidth="1.6" />
      <path d="M180 146 208 97M186 146l28-49M182 142h8M187 133h8M192 124h9M198 114h8M203 105h8" stroke={wood} strokeWidth="3" fill="none" /><path d="M178 99h38" stroke={wood} strokeWidth="4" />
      <g fill="none" stroke={dark} strokeWidth="2.200"><circle cx="22" cy="138" r="8" /><circle cx="42" cy="138" r="8" /><path d="M22 138l7-13h9l4 13M29 125l5 13h-12M37 121h5" stroke={red} /></g>
    </g>
  ),
  konbini: (
    <g>
      <rect x="26" y="50" width="190" height="96" rx="3" fill={wall} />
      <rect x="20" y="40" width="202" height="10" rx="2" fill="var(--putih)" />
      <rect x="20" y="50" width="202" height="9" fill="var(--daun2)" /><rect x="20" y="59" width="202" height="5" fill={lamp} /><rect x="20" y="64" width="202" height="5" fill={red} />
      <rect className="salju" x="18" y="34" width="206" height="8" rx="4" fill="#fff" />
      <Sign x={42} y={42} w={78} h={24} text="コンビニ" size={14} fill={white} color="var(--daun2)" />
      <rect x="36" y="78" width="96" height="60" rx="2" fill={dark} /><rect x="39" y="81" width="90" height="54" fill={K} />
      <path d="M39 100h90M39 119h90" stroke={wood} strokeWidth="2.500" />
      <g fill={red}><rect x="44" y="90" width="6" height="9" /><rect x="70" y="90" width="6" height="9" /><rect x="112" y="108" width="6" height="10" /></g>
      <g fill="var(--biru)"><rect x="52" y="87" width="5" height="12" /><rect x="59" y="87" width="5" height="12" /><rect x="96" y="90" width="9" height="9" /><rect x="84" y="126" width="12" height="8" /></g>
      <g fill={white}><path d="m44 118 6-10 6 10zM58 118l6-10 6 10zM72 118l6-10 6 10z" /><rect x="110" y="124" width="14" height="10" /></g><path d="M48 118v-4h4v4M62 118v-4h4v4M76 118v-4h4v4" fill={dark} />
      <g fill="var(--daun2)"><rect x="82" y="88" width="8" height="11" /><rect x="110" y="88" width="5" height="11" /><rect x="118" y="88" width="5" height="11" /><rect x="96" y="110" width="8" height="8" /><rect x="46" y="125" width="10" height="9" /><rect x="60" y="125" width="10" height="9" /></g>
      <rect x="142" y="78" width="54" height="68" rx="2" fill={dark} /><rect x="145" y="81" width="23" height="65" fill={K} /><rect x="170" y="81" width="23" height="65" fill={K} />
      <path d="M145 112h48" stroke={white} strokeWidth="3" opacity=".7" />
      <rect x="203" y="126" width="12" height="20" rx="1.500" fill={wood} /><path d="M206 128l-2-16M210 128l1-18M213 128l4-14" stroke={red} strokeWidth="2.600" strokeLinecap="round" />
      <Bush x={22} y={146} s={0.8} />
    </g>
  ),
  pasar: (
    <g>
      <rect x="34" y="56" width="172" height="90" fill={wall2} /><TileRoof x={34} y={56} w={172} h={28} />
      <Sign x={84} y={62} w={72} h={20} text="八百屋" size={14} />
      <rect x="44" y="88" width="152" height="58" fill={K} />
      <Awning x={36} y={84} w={168} h={12} n={12} a="var(--daun2)" />
      <path d="M58 100v14M120 100v10M184 100v14" stroke={dark} strokeWidth="1.500" /><path d="M52 114h12l3 5H49ZM178 114h12l3 5h-18Z" fill={lamp} />
      <path d="M48 124h46l5 22H43ZM98 124h44l4 22H94ZM146 124h46l5 22h-56Z" fill={wood} />
      <path d="M46 132h50M97 132h47M143 132h51" stroke={wood2} strokeWidth="2" />
      <g fill={red}>{[53, 62, 71, 80, 89].map((x) => <circle key={x} cx={x} cy="121" r="5" />)}<circle cx="66" cy="114" r="5" /><circle cx="76" cy="114" r="5" /></g>
      <g fill="#f08a24">{[104, 113, 122, 131].map((x) => <circle key={x} cx={x} cy="121" r="5" />)}<circle cx="118" cy="114" r="5" /></g>
      <g fill="var(--daun)">{[153, 166, 179].map((x) => <path key={x} d={`M${x - 7} 124q0-10 7-10t7 10Z`} />)}</g>
      <g fill={white}><rect x="60" y="133" width="20" height="10" rx="1" /><rect x="110" y="133" width="20" height="10" rx="1" /><rect x="158" y="133" width="22" height="10" rx="1" /></g>
      <g fill={dark} fontSize="7.500" textAnchor="middle" className="papan-toko"><text x="70" y="140.800">¥98</text><text x="120" y="140.800">¥120</text><text x="169" y="140.800">¥150</text></g>
      <Lantern x={26} y={78} /><Lantern x={214} y={78} />
    </g>
  ),
  stasiun: (
    <g>
      <rect x="40" y="64" width="160" height="82" fill={wall} /><rect x="40" y="132" width="160" height="14" fill={wall2} />
      <TileRoof x={40} y={64} w={160} h={22} />
      <path d="M88 64V40l32-22 32 22v24Z" fill={wall} /><path d="m82 44 38-28 38 28-5 6-33-24-33 24Z" fill={roof2} />
      <path className="salju" d="m84 41 36-28 36 28-4 3-32-21-32 21Z" fill="#fff" />
      <circle cx="120" cy="47" r="12" fill={wood} /><circle cx="120" cy="47" r="9.500" fill={white} /><path d="M120 41v6l4.500 3" stroke={dark} strokeWidth="2" fill="none" strokeLinecap="round" />
      <rect x="94" y="76" width="52" height="70" rx="2" fill={wood2} /><rect x="98" y="92" width="44" height="54" fill={K} />
      <Sign x={96} y={74} w={48} h={16} text="改札口" size={11} fill="var(--biru)" />
      <g fill={wood}><rect x="98" y="124" width="7" height="22" /><rect x="116.500" y="124" width="7" height="22" /><rect x="135" y="124" width="7" height="22" /></g><path d="M105 130h5M123 130h5" stroke={red} strokeWidth="3.500" />
      <Panes x={52} y={84} w={32} h={30} rows={2} /><Panes x={156} y={84} w={32} h={30} rows={2} />
      <path d="M54 132h28M58 132v14M78 132v14" stroke={wood} strokeWidth="3.500" />
      <g><path d="M216 146V76" stroke={dark} strokeWidth="4" /><path d="m205 74 22 14M227 74l-22 14" stroke={lamp} strokeWidth="5" strokeLinecap="round" /><rect x="203" y="94" width="26" height="12" rx="6" fill={dark} /><circle cx="210" cy="100" r="4" fill={red} /><circle cx="222" cy="100" r="4" fill={red} opacity=".45" /></g>
      <Bush x={24} y={146} />
    </g>
  ),
  kafe: (
    <g>
      <rect x="62" y="48" width="104" height="98" fill={wall} /><rect x="56" y="40" width="116" height="10" rx="2" fill={roof2} />
      <rect className="salju" x="54" y="34" width="120" height="9" rx="4" fill="#fff" />
      <Panes x={74} y={56} w={32} h={24} /><Panes x={122} y={56} w={32} h={24} />
      <Sign x={78} y={84} w={72} h={15} text="喫茶店" size={11} fill={roof2} />
      <Awning x={60} y={99} w={108} h={9} n={9} a={roof} />
      <rect x="70" y="112" width="52" height="28" fill={wood} /><rect x="73" y="115" width="46" height="22" fill={K} />
      <path d="M88 129h12v5q-6 4-12 0ZM100 130q5 0 0 4" fill={white} stroke={white} strokeWidth="1.200" /><path d="M92 125q-2-3 0-5M96 125q-2-3 0-5" stroke={white} strokeWidth="1.500" fill="none" />
      <rect x="130" y="112" width="26" height="34" fill={wood2} /><rect x="134" y="116" width="18" height="18" fill={K} />
      <g><path d="M30 146V78" stroke={dark} strokeWidth="5" /><circle cx="30" cy="68" r="15" fill={dark} /><circle cx="30" cy="68" r="11.500" fill={white} /><path d="M30 60v8l6 3" stroke={red} strokeWidth="2.400" fill="none" strokeLinecap="round" /><path d="M20 146h20" stroke={dark} strokeWidth="5" /></g>
      <Tree x={202} y={146} s={1.05} />
      <path d="M176 134h36M180 134v12M208 134v12M176 126h36" stroke={wood} strokeWidth="4" />
    </g>
  ),
  "toko-buku": (
    <g>
      <rect x="44" y="50" width="152" height="96" fill={wall2} /><TileRoof x={44} y={50} w={152} h={24} />
      <Sign x={72} y={58} w={96} h={22} text="漢字と言葉" size={14} />
      <rect x="54" y="88" width="84" height="52" fill={wood} /><rect x="57" y="91" width="78" height="46" fill={K} /><path d="M57 114h78" stroke={wood} strokeWidth="3" />
      {[[60, red], [66, "var(--biru)"], [73, lamp], [79, "var(--daun)"], [88, red], [94, white], [101, "var(--biru)"], [112, "var(--daun)"], [118, red], [126, "var(--biru)"]].map(([x, c], i) => <rect key={x} x={x} y={i % 3 ? 96 : 99} width="5" height={i % 3 ? 17 : 14} fill={c as string} />)}
      {[[62, "var(--daun)"], [69, lamp], [75, red], [84, "var(--biru)"], [90, red], [104, white], [110, "var(--biru)"], [117, lamp], [124, red]].map(([x, c], i) => <rect key={x} x={x} y={i % 2 ? 119 : 122} width="5.500" height={i % 2 ? 18 : 15} fill={c as string} />)}
      <rect x="148" y="88" width="38" height="58" fill={wood2} /><rect x="152" y="92" width="30" height="54" fill={K} />
      <g fill="var(--biru)"><path d="M147 86h12.500v22H147ZM160.800 86h12.500v20h-12.500ZM174.600 86H187v22h-12.400Z" /></g><g fill={white} fontSize="9" textAnchor="middle" className="papan-toko"><text x="153.300" y="101">字</text><text x="167" y="100">と</text><text x="180.800" y="101">語</text></g>
      <path d="M14 146h28l-3-6H17ZM16 140h24v-6H16ZM19 134h20v-6H19Z" fill={red} /><path d="M16 134h24v6H16Z" fill={lamp} /><path d="M19 128h20v6H19Z" fill="var(--biru)" />
      <Bush x={214} y={146} />
    </g>
  ),
  sekolah: (
    <g>
      <rect x="28" y="66" width="184" height="80" fill={wall} /><rect x="22" y="58" width="196" height="10" rx="2" fill={roof} />
      <path d="M94 58V38l26-18 26 18v20Z" fill={wall} /><path d="m88 40 32-24 32 24-4 6-28-20-28 20Z" fill={roof2} />
      <path className="salju" d="m90 37 30-24 30 24-3 3-27-19-27 19ZM22 52h70v7H22ZM148 52h70v7h-70Z" fill="#fff" />
      <circle cx="120" cy="44" r="10" fill={wood} /><circle cx="120" cy="44" r="7.800" fill={white} /><path d="M120 39v5l-4 2.500" stroke={dark} strokeWidth="1.800" fill="none" strokeLinecap="round" />
      {[36, 64, 152, 180].map((x) => <g key={x}><Panes x={x} y={76} w={24} h={22} /><Panes x={x} y={108} w={24} h={22} /></g>)}
      <Sign x={94} y={70} w={52} h={18} text="文法" size={13} fill="var(--daun2)" />
      <rect x="96" y="94" width="48" height="52" fill={wood2} /><rect x="100" y="98" width="19" height="48" fill={K} /><rect x="121" y="98" width="19" height="48" fill={K} />
      <path d="M88 146h64v-4H88Z" fill={wood} /><path d="M10 146V96" stroke={wood} strokeWidth="3" /><path d="M11 98h16v12H11Z" fill={white} /><circle cx="19" cy="104" r="3.600" fill={red} />
      <Bush x={226} y={146} s={0.8} />
    </g>
  ),
  perpustakaan: (
    <g>
      <rect x="40" y="62" width="160" height="84" fill={wall} />
      <path d="M32 62 120 24l88 38Z" fill={roof} /><path d="M28 60h184v8H28Z" fill={roof2} /><path className="salju" d="M30 58 120 18l90 40q-12 4-22-2l-68-30-68 30q-10 6-22 2Z" fill="#fff" />
      <path d="M104 50q8-5 16 0 8-5 16 0v-12q-8-5-16 0-8-5-16 0Z" fill={white} /><path d="M120 38v12" stroke={roof2} strokeWidth="1.600" />
      <Sign x={90} y={70} w={60} h={18} text="図書館" size={13} />
      {[48, 76, 156, 184].map((x) => <rect key={x} x={x} y="70" width="9" height="70" fill={wall2} />)}
      <Panes x={59} y={94} w={15} h={40} cols={1} rows={3} /><Panes x={167} y={94} w={15} h={40} cols={1} rows={3} />
      <path d="M96 146v-36q0-14 24-14t24 14v36Z" fill={wood2} /><path d="M100 146v-34q0-11 18.500-11.500V146ZM121.500 146v-45.500Q140 101 140 112v34Z" fill={K} />
      <path d="M34 146h172v-6H34Z" fill={wood} />
      <Bush x={22} y={146} s={1.050} /><Bush x={218} y={146} s={1.050} />
    </g>
  ),
  radio: (
    <g transform="translate(6 6.400) scale(0.956)">
      <rect x="50" y="54" width="126" height="92" fill={wall2} /><rect x="44" y="46" width="138" height="10" rx="2" fill={roof} /><rect className="salju" x="42" y="39" width="142" height="9" rx="4" fill="#fff" />
      <path d="M150 46 160 12l10 34M153 36h14M156 26h8" stroke={dark} strokeWidth="2.600" fill="none" /><circle cx="160" cy="11" r="3.500" fill={red} />
      <path d="M170 6q5 5 0 11M176 2q9 9 0 19M150 6q-5 5 0 11M144 2q-9 9 0 19" stroke={red} strokeWidth="2.200" fill="none" strokeLinecap="round" />
      <Sign x={62} y={60} w={102} h={20} text="ラジオの店" size={14} fill="var(--biru)" />
      <rect x="60" y="88" width="66" height="48" fill={wood} /><rect x="63" y="91" width="60" height="42" fill={K} />
      <rect x="68" y="108" width="34" height="22" rx="3" fill={red} /><circle cx="78" cy="119" r="7" fill={dark} /><circle cx="78" cy="119" r="3" fill={lamp} /><path d="M89 114h9M89 119h9M89 124h9" stroke={white} strokeWidth="2" /><path d="m94 108 8-12" stroke={dark} strokeWidth="1.800" />
      <circle cx="113" cy="106" r="7" fill={dark} /><circle cx="113" cy="106" r="2.500" fill={red} /><path d="M108 120h10v10h-10Z" fill="var(--biru)" />
      <rect x="136" y="88" width="32" height="58" fill={wood2} /><rect x="140" y="92" width="24" height="54" fill={K} />
      <rect x="10" y="98" width="32" height="48" rx="3" fill={dark} /><circle cx="26" cy="111" r="6" fill={wall2} /><circle cx="26" cy="131" r="10.500" fill={wall2} /><circle cx="26" cy="131" r="4.500" fill={dark} /><circle cx="26" cy="111" r="2.500" fill={dark} />
      <path d="M192 112v-22l16-4v22" stroke={red} strokeWidth="3.200" fill="none" /><ellipse cx="188" cy="113" rx="5" ry="4" fill={red} /><ellipse cx="204" cy="109" rx="5" ry="4" fill={red} />
      <Bush x={204} y={146} s={0.9} />
    </g>
  ),
  shodo: (
    <g>
      <rect x="50" y="62" width="140" height="84" fill={wall} /><TileRoof x={50} y={62} w={140} h={32} />
      <Sign x={86} y={67} w={68} h={18} text="書道教室" size={13} />
      <rect x="58" y="90" width="124" height="56" fill={wood} />
      {[61, 91.500, 122, 152.500].map((x) => <g key={x}><rect x={x} y="93" width="27" height="53" fill={K} /><path d={`M${x} 110h27M${x} 128h27M${x + 13.500} 93v53`} stroke={wood} strokeWidth="1.300" /></g>)}
      <path d="M52 146h136v-5H52Z" fill={wood2} />
      <g><path d="M10 92h34" stroke={wood2} strokeWidth="4" strokeLinecap="round" /><rect x="13" y="94" width="28" height="46" fill="#fffdf4" /><path d="M10 141h34" stroke={wood2} strokeWidth="4" strokeLinecap="round" /><text x="27" y="126" textAnchor="middle" fontSize="24" fill="#16202c" className="papan-toko">永</text></g>
      <g transform="rotate(14 214 120)"><rect x="210" y="84" width="8" height="38" rx="4" fill={red} /><path d="M209 120h10l-1 9q-4 9-4 9t-4-9Z" fill="#fffdf4" /><path d="M210.500 130h7q-3.500 9-3.500 9t-3.500-9Z" fill="#16202c" /></g>
    </g>
  ),
  balai: (
    <g>
      <rect x="36" y="64" width="168" height="82" fill={wall} /><TileRoof x={36} y={64} w={168} h={20} /><rect x="76" y="34" width="88" height="14" fill={wall} /><TileRoof x={76} y={36} w={88} h={18} />
      <Sign x={78} y={70} w={84} h={20} text="試験会場" size={15} fill={red} />
      {[46, 180].map((x) => <g key={x}><rect x={x} y="72" width="15" height="58" fill={red} /><path d={`M${x} 130l7.500-6 7.500 6v4H${x}Z`} fill={red} /><text x={x + 7.500} y="92" textAnchor="middle" fontSize="11" fill={white} className="papan-toko">合</text><text x={x + 7.500} y="110" textAnchor="middle" fontSize="11" fill={white} className="papan-toko">格</text></g>)}
      <rect x="86" y="96" width="68" height="50" fill={wood2} /><rect x="90" y="100" width="29" height="46" fill={K} /><rect x="121" y="100" width="29" height="46" fill={K} />
      <Panes x={65} y={98} w={17} h={28} cols={1} rows={2} /><Panes x={158} y={98} w={17} h={28} cols={1} rows={2} />
      <path d="M72 146h96v-4H72Z" fill={wall2} />
      <Tree x={18} y={146} s={0.72} /><Tree x={224} y={146} s={0.72} />
    </g>
  ),
};

/** Satu petak jalan: langit, bukit, tanah, lalu bangunannya. */
export function PlaceArt({ place, lit, align = "center", className }: { place: Place; lit: boolean; className?: string; align?: "center" | "right" }) {
  return (
    <svg aria-hidden viewBox={align === "right" ? "0 0 240 170" : "120 0 1 170"} preserveAspectRatio={align === "right" ? "xMaxYMax meet" : "xMidYMax meet"} className={cn("overflow-visible", className)} data-nyala={lit || undefined}>
      <rect x="-1200" y="-200" width="2040" height="370" fill="var(--langit2)" />
      <path d="M-1200 120q60-26 120 0t120 0 120 0 120 0 120 0 120 0 120 0 120 0 120 0 120 0 120 0 120 0 120 0 120 0 120 0v50H-1200Z" fill="var(--bukit)" />
      <rect x="-1200" y="146" width="2040" height="24" fill="var(--jalan)" /><rect x="-1200" y="146" width="2040" height="3.500" fill="var(--tepi-jalan)" />
      {ART[place]}
      {lit ? null : <rect x="-1200" y="-200" width="2040" height="370" fill="var(--redup)" />}
    </svg>
  );
}
