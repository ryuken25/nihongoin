import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";

import { readMockContent } from "@/content/mock-reader";
import { mockExamAvailability } from "@/server/mock/runtime";

const temporaryDirectories: string[] = [];

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  for (const directory of temporaryDirectories.splice(0)) {
    rmSync(directory, { recursive: true, force: true });
  }
});

describe("ketersediaan konten simulasi", () => {
  it("mengembalikan kumpulan kosong ketika folder ujian tidak ada", async () => {
    mkdirSync(path.join(process.cwd(), "test-results"), { recursive: true });
    const root = mkdtempSync(path.join(process.cwd(), "test-results", "mock-missing-"));
    temporaryDirectories.push(root);
    await expect(readMockContent("n5", root)).resolves.toEqual({ questions: [], stimuli: [] });
  });

  it("menghitung ketersediaan secara terpisah untuk setiap ujian", async () => {
    vi.stubEnv("NIHONGOIN_TEST_MOCK_CONTENT_DIR", path.join(process.cwd(), "tests", "fixtures", "mock"));
    const availability = await mockExamAvailability();
    expect(availability).toEqual({ n5: true, n4: false, n3: false, n2: false, n1: false, jft: true });
  });

  it("mengabaikan folder test pada production", async () => {
    const fixtureRoot = path.join(process.cwd(), "tests", "fixtures", "mock");
    const root = path.join(process.cwd(), "test-results", "production-without-mock");
    vi.spyOn(process, "cwd").mockReturnValue(root);
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("NIHONGOIN_TEST_MOCK_CONTENT_DIR", fixtureRoot);
    const content = await readMockContent("n5");
    expect(content.questions).toEqual([]);
    expect(content.stimuli).toEqual([]);
  });
});
