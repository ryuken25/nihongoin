import { describe, expect, it } from "vitest";

import { loadLessonLevel } from "@/content/lesson-reader";
import { loadPracticeContent } from "@/content/practice-reader";
import { questionSchema } from "@/content/schema";
import { loadStoryForLesson } from "@/content/story-reader";
import {
  buildLightweightActivities,
  buildListenChooseActivities,
} from "@/lib/light-activities";
import { drawStoryReaction, type StoryReactionState } from "@/lib/story-reactions";

const lessonId = "n5/baru-sampai/belanja-konbini";
const lesson = loadLessonLevel("n5", "baru-sampai", "belanja-konbini")!;
const questions = loadPracticeContent("n5").questions.filter(
  (question) => question.lessonIds?.includes(lessonId),
);

describe("format ringan", () => {
  it("membuat pasangan kata dan susun ketuk dari data yang ada", () => {
    const first = buildLightweightActivities(lesson, questions, "ringan-a");
    const repeated = buildLightweightActivities(lesson, questions, "ringan-a");
    expect(first).toEqual(repeated);
    expect(first.wordPairs).toHaveLength(1);
    expect(first.wordPairs[0]?.pairs).toHaveLength(5);
    expect(new Set(first.wordPairs[0]?.terms.map((item) => item.pairId))).toEqual(
      new Set(first.wordPairs[0]?.meanings.map((item) => item.pairId)),
    );
    expect(first.sentenceTaps).toHaveLength(2);
    for (const activity of first.sentenceTaps) {
      expect(activity.prompt).toBe("Susun potongan katanya jadi kalimat yang benar.");
      expect(activity.tokens).toHaveLength(4);
      expect(new Set(activity.tokens.map((token) => token.id)).size).toBe(4);
      expect([...activity.correctOrder].sort()).toEqual([0, 1, 2, 3]);
    }
  });

  it("tidak membuat aktivitas dengar sebelum audio tersedia", () => {
    const silent = questions.map((question) => ({
      ...question,
      audioSegments: question.audioSegments.map((segment) => ({ ...segment, audioSrc: undefined })),
    }));
    expect(buildListenChooseActivities(silent)).toEqual([]);
    const source = questions.find((question) => question.type === "listening_quick_response")!;
    const ready = questionSchema.parse({
      ...source,
      audioSegments: source.audioSegments.map((segment) => ({
        ...segment,
        audioSrc: "/media/audio-uji.mp3",
      })),
    });
    const activities = buildListenChooseActivities([ready]);
    expect(activities).toHaveLength(1);
    expect(activities[0]?.audioSegments[0]?.audioSrc).toBe("/media/audio-uji.mp3");
  });
});

describe("reaksi cerita", () => {
  it("tidak mengulang reaksi dalam satu sesi dan berhenti saat stok habis", () => {
    const story = loadStoryForLesson(lessonId)!;
    let state: StoryReactionState = { usedReactionIds: [] };
    const ids: string[] = [];
    for (let index = 0; index < 5; index += 1) {
      const drawn = drawStoryReaction(state, story.reactions, "correct", `reaksi-${index}`);
      expect(drawn.reaction).not.toBeNull();
      state = drawn.state;
      ids.push(drawn.reaction!.id);
    }
    expect(new Set(ids).size).toBe(5);
    const empty = drawStoryReaction(state, story.reactions, "correct", "reaksi-habis");
    expect(empty.reaction).toBeNull();
    expect(empty.state).toEqual(state);

    const firstSequence: string[] = [];
    let firstState: StoryReactionState = { usedReactionIds: [] };
    for (let index = 0; index < 5; index += 1) {
      const drawn = drawStoryReaction(firstState, story.reactions, "correct", `reaksi-${index}`);
      firstState = drawn.state;
      firstSequence.push(drawn.reaction!.id);
    }
    expect(firstSequence).toEqual(ids);
  });
});
