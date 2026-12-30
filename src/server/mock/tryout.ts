import "server-only";

import { existsSync } from "node:fs";
import path from "node:path";

import { timedSections, type ExamId, type QuestionType } from "@/config/exams";
import { SPOKEN_CHOICE_TYPES, TRYOUT_PLAN } from "@/config/tryout";
import type { Question } from "@/content/schema";
import { MockRuleError, type MockContent } from "@/server/mock/service";

function audioReady(question: Question): boolean {
  return question.audioSegments.every((segment) => {
    if (!segment.audioSrc) return false;
    if (!segment.audioSrc.startsWith("/media/mock/")) return segment.audioSrc.startsWith("/media/");
    const root = path.resolve(process.cwd(), "private");
    const filename = path.resolve(root, segment.audioSrc.slice(1));
    return filename.startsWith(`${root}${path.sep}`) && existsSync(filename);
  });
}

/** Soal yang boleh masuk try out. Draf dan soal mendengar tanpa suara lengkap tidak ikut. */
export function tryoutPool(content: MockContent, exam: ExamId, sectionId: string, type: QuestionType): Question[] {
  const spoken = SPOKEN_CHOICE_TYPES.has(type);
  return content.questions.filter((question) =>
    question.exam === exam &&
    question.type === type &&
    question.timedSection === sectionId &&
    question.status !== "draft" &&
    audioReady(question) &&
    (!spoken || Boolean(content.voices?.[question.id]?.options)) &&
    (type !== "listening_quick_response" || question.choices.length === 3));
}

function shuffled<T>(items: readonly T[], random: () => number): T[] {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const other = Math.floor(random() * (index + 1));
    [result[index], result[other]] = [result[other]!, result[index]!];
  }
  return result;
}

/** Soal dengan teks yang sama tetap satu rombongan, urut seperti di teksnya. */
function groups(questions: Question[]): Question[][] {
  const byStimulus = new Map<string, Question[]>();
  for (const question of questions) {
    const key = question.stimulusId ?? question.id;
    byStimulus.set(key, [...(byStimulus.get(key) ?? []), question]);
  }
  return [...byStimulus.values()].map((group) => group.sort((a, b) => a.order - b.order));
}

/**
 * Ambil rombongan yang jumlahnya pas. Rombongan di depan daftar didahulukan,
 * jadi soal yang belum pernah keluar dan urutan acaknya ikut menentukan.
 */
function exactGroups(candidates: Question[][], count: number): Question[][] | null {
  const reachable: Array<number[] | null> = Array.from({ length: count + 1 }, () => null);
  reachable[0] = [];
  candidates.forEach((group, index) => {
    for (let total = count; total >= group.length; total -= 1) {
      const before = reachable[total - group.length];
      if (!reachable[total] && before) reachable[total] = [...before, index];
    }
  });
  return reachable[count]?.map((index) => candidates[index]!) ?? null;
}

function pickPart(pool: Question[], count: number, seen: ReadonlySet<string>, random: () => number): Question[] | null {
  if (pool.length < count) return null;
  const all = shuffled(groups(pool), random);
  const wasSeen = (group: Question[]) => group.some((question) => seen.has(question.id));
  const candidates = [...all.filter((group) => !wasSeen(group)), ...all.filter(wasSeen)];
  const exact = exactGroups(candidates, count);
  // Kalau tidak ada gabungan yang pas, rombongan terakhir dipotong.
  const chosen = exact ? exact.flat() : candidates.flat().slice(0, count);
  return chosen.length === count ? chosen : null;
}

export function pickTryoutQuestions(
  content: MockContent,
  exam: ExamId,
  seen: ReadonlySet<string> = new Set(),
  random: () => number = Math.random,
): Question[] {
  return timedSections[exam].flatMap((section) =>
    (TRYOUT_PLAN[exam][section.id] ?? []).flatMap(([type, count]) => {
      const picked = pickPart(tryoutPool(content, exam, section.id, type), count, seen, random);
      if (!picked) throw new MockRuleError("CONTENT_UNAVAILABLE", "Try out belum tersedia", 503);
      return picked;
    }));
}

export function hasTryoutContent(content: MockContent, exam: ExamId): boolean {
  return timedSections[exam].every((section) =>
    (TRYOUT_PLAN[exam][section.id] ?? []).every(([type, count]) => tryoutPool(content, exam, section.id, type).length >= count));
}
