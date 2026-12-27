export type StimulusBlock =
  | { kind: "lines"; lines: string[] }
  | { kind: "table"; rows: string[][] };

/** Pisahkan teks bacaan menjadi baris biasa dan tabel. Pemisah kolom adalah ｜ (lebar penuh). */
export function splitStimulusText(text: string): StimulusBlock[] {
  const blocks: StimulusBlock[] = [];
  for (const line of text.replace(/\r\n?/gu, "\n").trim().split("\n")) {
    const last = blocks.at(-1);
    if (!line.includes("｜")) {
      if (last?.kind === "lines") last.lines.push(line);
      else if (line.trim()) blocks.push({ kind: "lines", lines: [line] });
      continue;
    }
    const cells = line.split("｜").map((cell) => cell.trim());
    if (last?.kind === "table" && last.rows[0]!.length === cells.length) last.rows.push(cells);
    else blocks.push({ kind: "table", rows: [cells] });
  }
  return blocks;
}
