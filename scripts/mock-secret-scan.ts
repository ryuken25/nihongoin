import type { Question } from "@/content/schema";

export type SecretQuestion = Pick<
  Question,
  "id" | "evidence" | "explanation" | "audioSegments"
> & { correctOrder?: number[] };

export interface MockSecretMarkers {
  keys: string[];
  explanations: string[];
  transcripts: string[];
  orders: string[];
}

export function mockSecretMarkers(questions: SecretQuestion[]): MockSecretMarkers {
  return {
    keys: questions.map((question) => question.evidence.split(":")[0]!.trim()),
    explanations: questions.map((question) => question.explanation.trim()),
    transcripts: questions.flatMap((question) => question.audioSegments.map((segment) => segment.script.split(" ")[0]!.trim())),
    orders: questions.flatMap((question) =>
      question.correctOrder
        ? [question.correctOrder.join(","), question.correctOrder.join(", ")]
        : [],
    ),
  };
}

export function scanMockSecretMarkers(text: string, questions: SecretQuestion[]): string[] {
  const markers = mockSecretMarkers(questions);
  return Object.values(markers).flat().filter((marker) => marker.length > 0 && text.includes(marker));
}

const FORBIDDEN_FIELDS = new Set([
  "answerIndex",
  "correctIndex",
  "correctOrder",
  "starOrderChecks",
  "translation",
  "explanation",
  "whyWrong",
  "evidence",
  "audioSegments",
  "reading",
  "script",
]);

export function assertSafePreSubmission(value: unknown, questions: SecretQuestion[]): void {
  const leaks = new Set(scanMockSecretMarkers(JSON.stringify(value), questions));
  function walk(item: unknown) {
    if (Array.isArray(item)) {
      item.forEach(walk);
      return;
    }
    if (typeof item !== "object" || item === null) return;
    for (const [key, child] of Object.entries(item)) {
      if (FORBIDDEN_FIELDS.has(key)) leaks.add(`field:${key}`);
      walk(child);
    }
  }
  walk(value);
  if (leaks.size > 0) throw new Error(`Rahasia simulasi bocor: ${[...leaks].join(", ")}`);
}
