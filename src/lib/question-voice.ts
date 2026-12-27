type Marks = ReadonlyArray<readonly [number, number]>;

/** Pilihan yang sedang dibaca pada detik ini. Null selama soalnya yang dibaca. */
export function choiceAt(marks: Marks, seconds: number): number | null {
  let current = -1;
  for (const [choiceIndex, start] of marks) {
    if (start > seconds) break;
    current = choiceIndex;
  }
  return current < 0 ? null : current;
}
