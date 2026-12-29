/**
 * Pencocokan goresan tangan dengan goresan acuan KanjiVG.
 * Semua fungsi murni dan tidak butuh DOM. Satuan kotaknya 109 x 109.
 */
export type StrokePoint = [number, number];

export type StrokeMatch =
  | { kind: "ok" }
  | { kind: "reversed" }
  /** `stroke` dihitung dari 1. */
  | { kind: "wrong-order"; stroke: number }
  | { kind: "too-short" }
  | { kind: "off" };

export type MatchMode = "trace" | "recall";

interface Shape {
  points: StrokePoint[];
  length: number;
  center: StrokePoint;
  /** Jarak lurus dari awal ke akhir. */
  chord: number;
}

const SAMPLES = 32;
/** Seberapa jauh titik boleh bergeser saat dipasangkan, supaya beda proporsi tikungan tidak dihukum. */
const WINDOW = 5;
/** Selisih jarak yang dianggap jelas lebih dekat ke goresan lain. */
const CLEARLY_CLOSER = 6.5;

/** Goresan yang kurang dari bagian ini dari acuannya dianggap berhenti di tengah jalan. */
const SHORTEST = 0.55;

const ARGUMENTS: Record<string, number> = { M: 2, L: 2, H: 1, V: 1, C: 6, S: 4 };

/** Titik di sepanjang jalur, rapat dan belum berjarak sama. Mendukung M L H V C S, absolut dan relatif. */
export function parseStrokePath(d: string): StrokePoint[] {
  const tokens = d.match(/[A-Za-z]|[-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/gi) ?? [];
  const points: StrokePoint[] = [];
  let command = "";
  let x = 0;
  let y = 0;
  let control: StrokePoint | null = null;
  let at = 0;

  const curve = (x1: number, y1: number, x2: number, y2: number, x3: number, y3: number) => {
    const rough = Math.hypot(x1 - x, y1 - y) + Math.hypot(x2 - x1, y2 - y1) + Math.hypot(x3 - x2, y3 - y2);
    const steps = Math.max(4, Math.min(40, Math.ceil(rough / 1.5)));
    for (let step = 1; step <= steps; step += 1) {
      const t = step / steps;
      const u = 1 - t;
      points.push([
        u * u * u * x + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t * t * t * x3,
        u * u * u * y + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t * y3,
      ]);
    }
    control = [x2, y2];
    x = x3;
    y = y3;
  };

  while (at < tokens.length) {
    if (/[A-Za-z]/.test(tokens[at]!)) {
      command = tokens[at]!;
      at += 1;
    } else if (command === "") {
      throw new Error(`Jalur goresan tidak diawali perintah: ${d}`);
    }
    const name = command.toUpperCase();
    const count = ARGUMENTS[name];
    if (!count) throw new Error(`Perintah jalur ${command} tidak didukung: ${d}`);
    const values = tokens.slice(at, at + count).map(Number);
    if (values.length < count || values.some(Number.isNaN)) throw new Error(`Angka jalur kurang: ${d}`);
    at += count;
    const relative = command !== name;
    const dx = relative ? x : 0;
    const dy = relative ? y : 0;
    const [a, b, c, e, f, g] = values as [number, number, number, number, number, number];
    if (name === "C") {
      curve(dx + a, dy + b, dx + c, dy + e, dx + f, dy + g);
    } else if (name === "S") {
      const mirrored: StrokePoint = control ? [2 * x - control[0], 2 * y - control[1]] : [x, y];
      curve(mirrored[0], mirrored[1], dx + a, dy + b, dx + c, dy + e);
    } else {
      if (name === "H") x = dx + a;
      else if (name === "V") y = dy + a;
      else {
        x = dx + a;
        y = dy + b;
      }
      control = null;
      points.push([x, y]);
      // Pasangan angka sesudah M dibaca sebagai garis lurus.
      if (name === "M") command = relative ? "l" : "L";
    }
  }
  return points;
}

export function lengthOf(points: readonly StrokePoint[]): number {
  let total = 0;
  for (let index = 1; index < points.length; index += 1) {
    total += Math.hypot(points[index]![0] - points[index - 1]![0], points[index]![1] - points[index - 1]![1]);
  }
  return total;
}

/** Titik berjarak sama di sepanjang garis, termasuk kedua ujungnya. */
export function resample(points: readonly StrokePoint[], count = SAMPLES): StrokePoint[] {
  const first = points[0];
  if (!first) return [];
  const total = lengthOf(points);
  if (total === 0) return Array.from({ length: count }, () => [first[0], first[1]]);
  const result: StrokePoint[] = [[first[0], first[1]]];
  const gap = total / (count - 1);
  let walked = 0;
  for (let index = 1; index < points.length && result.length < count - 1; index += 1) {
    const [ax, ay] = points[index - 1]!;
    const [bx, by] = points[index]!;
    const piece = Math.hypot(bx - ax, by - ay);
    while (result.length < count - 1 && gap * result.length <= walked + piece && piece > 0) {
      const t = (gap * result.length - walked) / piece;
      result.push([ax + (bx - ax) * t, ay + (by - ay) * t]);
    }
    walked += piece;
  }
  const last = points[points.length - 1]!;
  while (result.length < count) result.push([last[0], last[1]]);
  return result;
}

/** Buang getaran jari: titik yang terlalu rapat dilewati, sisanya dirata-rata dengan tetangganya. */
export function smoothPoints(points: readonly StrokePoint[], spacing = 1.2): StrokePoint[] {
  const first = points[0];
  if (!first) return [];
  const kept: StrokePoint[] = [first];
  for (const point of points) {
    const last = kept[kept.length - 1]!;
    if (Math.hypot(point[0] - last[0], point[1] - last[1]) >= spacing) kept.push(point);
  }
  const end = points[points.length - 1]!;
  if (kept.length > 1) kept[kept.length - 1] = end;
  else if (end[0] !== first[0] || end[1] !== first[1]) kept.push(end);
  return kept.map((point, index) => {
    const before = kept[index - 1];
    const after = kept[index + 1];
    if (!before || !after) return [point[0], point[1]];
    return [(before[0] + 2 * point[0] + after[0]) / 4, (before[1] + 2 * point[1] + after[1]) / 4];
  });
}

function shapeOf(points: readonly StrokePoint[]): Shape {
  const sampled = resample(points);
  const start = sampled[0]!;
  const end = sampled[sampled.length - 1]!;
  return {
    points: sampled,
    length: lengthOf(points),
    center: [
      sampled.reduce((sum, point) => sum + point[0], 0) / sampled.length,
      sampled.reduce((sum, point) => sum + point[1], 0) / sampled.length,
    ],
    chord: Math.hypot(end[0] - start[0], end[1] - start[1]),
  };
}

const references = new Map<string, Shape>();

function referenceOf(d: string): Shape {
  let shape = references.get(d);
  if (!shape) {
    shape = shapeOf(parseStrokePath(d));
    references.set(d, shape);
  }
  return shape;
}

/** Kait di ujung yang berbalik arah, seperti di こ, boleh tidak ditulis. Belokan siku seperti di 口 tetap wajib. */
function withoutHook({ points, length }: Shape): Shape | null {
  const last = points.length - 1;
  const [endX, endY] = points[last]!;
  let corner = 0;
  let sharpest = -0.72;
  for (let at = Math.ceil(last * 0.62); at <= last - 2; at += 1) {
    const [x, y] = points[at]!;
    const [beforeX, beforeY] = points[at - 2]!;
    const turn = ((x - beforeX) * (endX - x) + (y - beforeY) * (endY - y)) / (Math.hypot(x - beforeX, y - beforeY) * Math.hypot(endX - x, endY - y) || 1);
    if (turn < sharpest) { sharpest = turn; corner = at; }
  }
  return corner > 0 && length * (1 - corner / last) <= 20 ? shapeOf(points.slice(0, corner + 1)) : null;
}

const hookless = new Map<string, Shape | null>();

/** Acuan yang dipakai menilai: bentuk lengkap, atau yang tanpa kait kalau tulisannya lebih mirip itu. */
function targetOf(user: Shape, d: string): Shape {
  const full = referenceOf(d);
  let plain = hookless.get(d);
  if (plain === undefined) {
    plain = withoutHook(full);
    hookless.set(d, plain);
  }
  // Tanpa kait pun sisanya harus ditulis sampai ujung, bukan berhenti di tengah.
  if (!plain || user.length < plain.length * 0.8) return full;
  const nearest = (shape: Shape) => Math.min(compare(user, shape).form, compare(user, shape, true).form);
  return nearest(plain) < nearest(full) ? plain : full;
}

/** Panjang goresan acuan. */
export function strokeLength(d: string): number {
  return referenceOf(d).length;
}

/** Titik berjarak sama di goresan acuan. */
export function strokePoints(d: string): readonly StrokePoint[] {
  return referenceOf(d).points;
}

/** Rata-rata jarak dua garis dengan pasangan titik yang boleh bergeser sedikit tapi tetap berurutan. */
function distance(a: readonly StrokePoint[], b: readonly StrokePoint[], shiftX = 0, shiftY = 0): number {
  const size = a.length;
  let sums = new Float64Array(size).fill(Infinity);
  let steps = new Float64Array(size);
  for (let row = 0; row < size; row += 1) {
    const nextSums = new Float64Array(size).fill(Infinity);
    const nextSteps = new Float64Array(size);
    const [ax, ay] = a[row]!;
    for (let column = Math.max(0, row - WINDOW); column <= Math.min(size - 1, row + WINDOW); column += 1) {
      const gap = Math.hypot(ax - b[column]![0] + shiftX, ay - b[column]![1] + shiftY);
      let best = row === 0 && column === 0 ? 0 : Infinity;
      let taken = 0;
      if (row > 0 && column > 0 && sums[column - 1]! < best) { best = sums[column - 1]!; taken = steps[column - 1]!; }
      if (row > 0 && sums[column]! < best) { best = sums[column]!; taken = steps[column]!; }
      if (column > 0 && nextSums[column - 1]! < best) { best = nextSums[column - 1]!; taken = nextSteps[column - 1]!; }
      nextSums[column] = best + gap;
      nextSteps[column] = taken + 1;
    }
    sums = nextSums;
    steps = nextSteps;
  }
  return sums[size - 1]! / steps[size - 1]!;
}

interface Comparison {
  /** Jarak di tempatnya. */
  place: number;
  /** Jarak setelah titik tengahnya disamakan, jadi hanya bentuk. */
  form: number;
  start: number;
  end: number;
  /** Kosinus sudut antara arah keseluruhan kedua goresan. */
  heading: number;
  /** Belokannya cukup terasa, bukan ditarik lurus dari awal ke akhir. */
  bent: boolean;
}

/** Simpangan terjauh dari garis lurus awal ke akhir, di sisi kiri dan di sisi kanan. */
function bulge(points: readonly StrokePoint[]): [number, number] {
  const [ax, ay] = points[0]!;
  const [bx, by] = points[points.length - 1]!;
  const chord = Math.hypot(bx - ax, by - ay) || 1;
  let left = 0;
  let right = 0;
  for (const [x, y] of points) {
    const side = ((bx - ax) * (y - ay) - (by - ay) * (x - ax)) / chord;
    left = Math.max(left, -side);
    right = Math.max(right, side);
  }
  return [left, right];
}

const CLEAR_BEND = 11;

function followsBend(drawn: readonly StrokePoint[], target: readonly StrokePoint[]): boolean {
  const wanted = bulge(target);
  const made = bulge(drawn);
  const widest = Math.max(...wanted);
  // Goresan berkelok ke dua sisi cukup terasa di salah satunya.
  return widest < CLEAR_BEND || ([0, 1] as const).some((side) => wanted[side] >= widest * 0.5 && made[side] >= wanted[side] * 0.45);
}

/** Lingkaran seperti handakuten boleh dimulai dari titik mana saja. */
function isClosed(shape: Shape): boolean {
  return shape.length > 0 && shape.chord < shape.length * 0.2 && shape.length < 60;
}

function startNearest(points: readonly StrokePoint[], [x, y]: StrokePoint): StrokePoint[] {
  const ring = points.slice(0, -1);
  let nearest = 0;
  ring.forEach((point, index) => {
    if (Math.hypot(point[0] - x, point[1] - y) < Math.hypot(ring[nearest]![0] - x, ring[nearest]![1] - y)) nearest = index;
  });
  return [...ring.slice(nearest), ...ring.slice(0, nearest), ring[nearest]!];
}

function compare(user: Shape, reference: Shape, backwards = false): Comparison {
  const drawn = backwards ? [...user.points].reverse() : user.points;
  const closed = isClosed(reference);
  const drawnStart = drawn[0]!;
  const drawnEnd = drawn[drawn.length - 1]!;
  const shiftX = reference.center[0] - user.center[0];
  const shiftY = reference.center[1] - user.center[1];
  const target = closed
    ? startNearest(reference.points, [drawnStart[0] + shiftX, drawnStart[1] + shiftY])
    : reference.points;
  const start = target[0]!;
  const end = target[target.length - 1]!;
  const chords = user.chord * reference.chord;
  return {
    place: distance(drawn, target),
    form: distance(drawn, target, shiftX, shiftY),
    start: Math.hypot(drawnStart[0] - start[0], drawnStart[1] - start[1]),
    end: Math.hypot(drawnEnd[0] - end[0], drawnEnd[1] - end[1]),
    heading: closed
      ? 1
      : chords === 0
        ? 0
        : ((drawnEnd[0] - drawnStart[0]) * (end[0] - start[0]) + (drawnEnd[1] - drawnStart[1]) * (end[1] - start[1])) / chords,
    bent: reference.chord <= reference.length * 0.35 || followsBend(drawn, target),
  };
}

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

function fits(user: Shape, reference: Shape, comparison: Comparison, mode: MatchMode): boolean {
  const ease = mode === "recall" ? 1.3 : 1;
  const { length } = reference;
  // Awal dan akhir yang berdekatan membuat arah keseluruhan tidak berarti, bentuknya yang menentukan.
  const headingCounts = reference.chord > reference.length * 0.35;
  return (
    user.length >= length * SHORTEST &&
    user.length <= length * 1.6 + 8 * ease &&
    comparison.bent &&
    comparison.place <= ease * clamp(10 + length * 0.05, 11, 14) &&
    comparison.form <= ease * clamp(length * 0.1, 3, 7.5) &&
    comparison.start <= ease * clamp(12 + length * 0.08, 13, 21) &&
    comparison.end <= ease * clamp(12 + length * 0.14, 13, 28) &&
    (!headingCounts || comparison.heading >= (mode === "recall" ? 0.5 : 0.6))
  );
}

/** Goresan yang tidak sampai sepanjang ini dianggap sentuhan tidak sengaja. */
export const TAP_LENGTH = 2.5;

/**
 * Nilai goresan pengguna untuk goresan ke-`index` (mulai dari 0).
 * `strokes` adalah semua jalur huruf itu, dipakai untuk mengenali urutan yang tertukar.
 */
export function matchStroke(
  points: readonly StrokePoint[],
  strokes: readonly string[],
  index: number,
  mode: MatchMode = "trace",
): StrokeMatch {
  const expected = strokes[index];
  if (expected === undefined || points.length === 0) return { kind: "off" };
  const user = shapeOf(smoothPoints(points));
  if (user.length < TAP_LENGTH) return { kind: "too-short" };

  const reference = targetOf(user, expected);
  const forward = compare(user, reference);
  const backward = compare(user, reference, true);
  const flipped = backward.form < forward.form && backward.place < forward.place;

  let otherIndex = -1;
  let otherPlace = Infinity;
  strokes.forEach((d, position) => {
    if (position === index) return;
    const candidate = referenceOf(d);
    // Yang letaknya jauh tidak perlu dihitung.
    if (Math.hypot(user.center[0] - candidate.center[0], user.center[1] - candidate.center[1]) > 20) return;
    const comparison = compare(user, candidate);
    if (comparison.place < otherPlace && fits(user, candidate, comparison, mode)) {
      otherIndex = position;
      otherPlace = comparison.place;
    }
  });

  const fitsExpected = !flipped && fits(user, reference, forward, mode);
  if (fitsExpected && forward.place - otherPlace <= CLEARLY_CLOSER) return { kind: "ok" };
  if (flipped && fits(user, reference, backward, mode) && backward.place - otherPlace <= CLEARLY_CLOSER) {
    return { kind: "reversed" };
  }
  if (otherIndex > index) return { kind: "wrong-order", stroke: otherIndex + 1 };
  if (
    otherIndex === -1 &&
    user.length < reference.length * SHORTEST &&
    forward.start <= 22 &&
    forward.end > Math.min(12, reference.length * 0.35) &&
    forward.heading > 0
  ) return { kind: "too-short" };
  return { kind: "off" };
}

/** Jalur svg yang halus dari titik tulisan tangan. */
export function smoothPath(points: readonly StrokePoint[]): string {
  const first = points[0];
  if (!first) return "";
  const show = (value: number) => String(Math.round(value * 10) / 10);
  let d = `M${show(first[0])} ${show(first[1])}`;
  for (let index = 1; index < points.length - 1; index += 1) {
    const [x, y] = points[index]!;
    const [nextX, nextY] = points[index + 1]!;
    d += `Q${show(x)} ${show(y)} ${show((x + nextX) / 2)} ${show((y + nextY) / 2)}`;
  }
  const last = points[points.length - 1]!;
  return `${d}L${show(last[0])} ${show(last[1])}`;
}
