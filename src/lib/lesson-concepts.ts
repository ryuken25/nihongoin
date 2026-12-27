import type { LessonLevel } from "@/content/lesson-schema";

export function lessonConceptNames(lesson: LessonLevel): Record<string, string> {
  const names = { ...lesson.conceptNames };
  for (const card of lesson.cards) {
    if (card.type === "term") {
      for (const term of card.terms) names[term.id] = term.word;
    } else if (card.type === "pattern") {
      names[card.conceptId] = card.pattern;
    }
  }
  return names;
}
