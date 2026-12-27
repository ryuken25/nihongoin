export interface OrderedSentenceTokens {
  tokens: ReadonlyArray<{
    choiceIndex: number;
    text: string;
  }>;
}

export function sentenceFromTokenOrder(
  activity: OrderedSentenceTokens,
  order: readonly number[],
): string {
  return order
    .map((choiceIndex) => activity.tokens.find((token) => token.choiceIndex === choiceIndex)?.text ?? "")
    .join("");
}

export function sentenceEnd(text: string | undefined): string {
  return text && /[。．.!！?？、，,]$/u.test(text) ? "" : ".";
}

export function isSentenceOrderingScaffold(prompt: string): boolean {
  return prompt.replace(/[\s＿_★。．.!！?？、，,「」『』（）()]/gu, "").length === 0;
}

interface PracticeProgressInput {
  currentIndex: number;
  originalCount: number;
  retryCount: number;
  answeredCount: number;
}

export function practiceProgress({
  currentIndex,
  originalCount,
  retryCount,
  answeredCount,
}: PracticeProgressInput): { label: string; value: number; max: number } {
  const isRetry = currentIndex >= originalCount;
  if (isRetry) {
    return {
      label: `Ulangan ${currentIndex - originalCount + 1} dari ${retryCount}`,
      value: Math.min(Math.max(answeredCount - originalCount, 0), retryCount),
      max: retryCount,
    };
  }
  return {
    label: `Soal ${currentIndex + 1} dari ${originalCount}`,
    value: Math.min(Math.max(answeredCount, 0), originalCount),
    max: originalCount,
  };
}
