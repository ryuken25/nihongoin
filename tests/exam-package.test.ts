import { afterEach, describe, expect, it, vi } from "vitest";

import { EXAM_IDS, type ExamId } from "@/config/exams";
import { loadActivityFile } from "@/content/activity-reader";
import { loadPracticeContent } from "@/content/practice-reader";
import { readMockContent } from "@/content/mock-reader";
import { dynamicParams, generateStaticParams, GET } from "@/app/konten/[exam]/route";
import type { ExamContentPackage } from "@/lib/exam-content";

afterEach(() => {
  vi.unstubAllEnvs();
});

async function packageFor(exam: ExamId): Promise<ExamContentPackage> {
  const response = await GET(new Request(`http://localhost/konten/${exam}`), {
    params: Promise.resolve({ exam }),
  });
  expect(response.status).toBe(200);
  return await response.json() as ExamContentPackage;
}

describe("paket konten publik per ujian", () => {
  it("membuat enam route statis dan menolak tambahan parameter", async () => {
    expect(generateStaticParams()).toEqual(EXAM_IDS.map((exam) => ({ exam })));
    expect(dynamicParams).toBe(false);
    const response = await GET(new Request("http://localhost/konten/lain"), {
      params: Promise.resolve({ exam: "lain" }),
    });
    expect(response.status).toBe(404);
  });

  it.each(EXAM_IDS)("paket %s hanya berisi latihan ujiannya sendiri", async (exam) => {
    const content = await packageFor(exam);
    const practice = loadPracticeContent(exam);
    const mock = await readMockContent(exam);
    const mockQuestionIds = new Set(mock.questions.map((question) => question.id));
    const mockStimulusIds = new Set(mock.stimuli.map((stimulus) => stimulus.id));

    expect(content.exam).toBe(exam);
    expect(content.questions.length).toBeGreaterThanOrEqual(60);
    expect(content.questions.map((question) => question.id)).toEqual(
      practice.questions.map((question) => question.id),
    );
    expect(content.questions.every((question) => question.exam === exam)).toBe(true);
    expect(content.questions.every((question) => !mockQuestionIds.has(question.id))).toBe(true);
    expect(content.stimuli.every((stimulus) => stimulus.exam === exam)).toBe(true);
    expect(content.stimuli.every((stimulus) => !mockStimulusIds.has(stimulus.id))).toBe(true);
    expect(content.lessons.every((lesson) => lesson.exam === exam)).toBe(true);
    expect(content.stories.every((story) => story.lessonId.startsWith(`${exam}/`))).toBe(true);
    expect(content.activities).toEqual(loadActivityFile(exam));
  });

  it("tidak mengirim konten draft pada production", async () => {
    vi.stubEnv("NODE_ENV", "production");
    for (const exam of EXAM_IDS) {
      const content = await packageFor(exam);
      expect(content.questions.every((question) => question.status !== "draft")).toBe(true);
      expect(content.stimuli.every((stimulus) => stimulus.status !== "draft")).toBe(true);
      expect(content.lessons.every((lesson) => lesson.status !== "draft")).toBe(true);
    }
  });
});
