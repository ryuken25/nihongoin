import type { LessonLevel } from "@/content/lesson-schema";

const additionalConceptNames: Record<string, string> = {
  irimasu: "いります",
  irimasen: "いりません",
  imasu: "います",
  "irimasu-vs-imasu": "いります dan います",
  "desu-request": "meminta barang dengan です",
  "fukuro-response": "menjawab tawaran kantong",
};

export function lessonConceptNames(lesson: LessonLevel): Record<string, string> {
  const names = { ...additionalConceptNames };
  for (const card of lesson.cards) {
    if (card.type === "term") {
      for (const term of card.terms) names[term.id] = term.word;
    } else if (card.type === "pattern") {
      names[card.conceptId] = card.pattern;
    }
  }
  return names;
}
