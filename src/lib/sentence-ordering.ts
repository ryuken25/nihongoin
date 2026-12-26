export interface SentenceOrderingData {
  prompt: string;
  choices: readonly unknown[];
  answerIndex: number;
  starPosition: number;
  correctOrder: number[];
  status?: "draft" | "ai_checked" | "reviewed";
  review?: { starOrderChecks?: string[] };
}

/**
 * Baca slot pada kalimat pertama. ★ adalah salah satu slot, bukan slot tambahan.
 * Contoh: ＿＿ ＿＿ ★ ＿＿ menghasilkan posisi 3.
 */
export function starPositionFromPrompt(prompt: string): number | null {
  const firstSentence = prompt.split("。")[0] ?? prompt;
  const slots = firstSentence.match(/＿＿|_{2,}|★/gu);
  if (!slots) return null;
  const starIndex = slots.indexOf("★");
  return starIndex < 0 ? null : starIndex + 1;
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
  const promptStarPosition = starPositionFromPrompt(question.prompt);
  if (promptStarPosition === null) {
    issues.push("Prompt harus memuat satu ★ di antara slot jawaban");
  } else if (question.starPosition !== promptStarPosition) {
    issues.push(
      `starPosition ${question.starPosition} tidak cocok dengan posisi ★ ${promptStarPosition} pada prompt`,
    );
  }
  const expectedOrder = question.correctOrder.join(",");
  const isPermutation = permutations.some(
    (order) => order.join(",") === expectedOrder,
  );
  if (!isPermutation) {
    issues.push("correctOrder harus memuat setiap indeks pilihan tepat satu kali");
  }
  if (
    promptStarPosition !== null &&
    question.correctOrder[promptStarPosition - 1] !== question.answerIndex
  ) {
    issues.push("answerIndex tidak cocok dengan posisi ★ pada prompt dan correctOrder");
  }

  if (question.status === "reviewed" || question.review?.starOrderChecks !== undefined) {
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
  }
  return issues;
}
