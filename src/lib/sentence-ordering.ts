export interface SentenceOrderingData {
  choices: readonly unknown[];
  answerIndex: number;
  starPosition: number;
  correctOrder: number[];
  review?: { starOrderChecks?: string[] };
}

export function enumerateOrderings(length: number): number[][] {
  if (length === 0) return [[]];
  const result: number[][] = [];
  for (let first = 0; first < length; first += 1) {
    const rest = Array.from({ length: length - 1 }, (_, index) =>
      index < first ? index : index + 1,
    );
    for (const tail of enumerateOrderings(length - 1)) {
      result.push([first, ...tail.map((index) => rest[index] ?? -1)]);
    }
  }
  return result;
}

export function checkSentenceOrdering(question: SentenceOrderingData): string[] {
  const issues: string[] = [];
  const permutations = enumerateOrderings(question.choices.length);
  const expectedOrder = question.correctOrder.join(",");
  const isPermutation = permutations.some(
    (order) => order.join(",") === expectedOrder,
  );
  if (!isPermutation) {
    issues.push("correctOrder harus memuat setiap indeks pilihan tepat satu kali");
  }
  if (question.correctOrder[question.starPosition - 1] !== question.answerIndex) {
    issues.push("answerIndex tidak cocok dengan posisi bintang pada correctOrder");
  }

  const expectedChecks = new Set(
    permutations.map((order) => {
      const key = order.join(",");
      return `${key}:${key === expectedOrder ? "diterima" : "ditolak"}`;
    }),
  );
  const actualChecks = question.review?.starOrderChecks ?? [];
  if (
    actualChecks.length !== expectedChecks.size ||
    new Set(actualChecks).size !== actualChecks.length ||
    actualChecks.some((check) => !expectedChecks.has(check))
  ) {
    issues.push(
      `starOrderChecks harus memeriksa ${expectedChecks.size} permutasi dan hanya menerima correctOrder`,
    );
  }
  return issues;
}
