import { describe, expect, it } from "vitest";

import { storyReactionSchema, type StoryReaction } from "@/content/story-schema";
import { drawStoryReaction, type StoryReactionState } from "@/lib/story-reactions";

function reaction(
  id: string,
  outcome: StoryReaction["outcome"],
  questionIds?: string[],
): StoryReaction {
  return storyReactionSchema.parse({
    id,
    outcome,
    questionIds,
    speaker: "raka",
    text: `Reaksi ${id}`,
  });
}

describe("pemilihan reaksi cerita", () => {
  it("mendahulukan reaksi soal yang cocok dan tidak memakainya untuk soal lain", () => {
    const reactions = [
      reaction("umum", "correct"),
      reaction("khusus-satu", "correct", ["soal-1"]),
      reaction("khusus-dua", "correct", ["soal-2"]),
      reaction("salah-satu", "incorrect", ["soal-1"]),
    ];
    const empty: StoryReactionState = { usedReactionIds: [] };

    const first = drawStoryReaction(empty, reactions, "correct", "acak", "soal-1");
    expect(first.reaction?.id).toBe("khusus-satu");
    expect(first.state).toEqual(empty);

    const repeated = drawStoryReaction(first.state, reactions, "correct", "acak", "soal-1");
    expect(repeated.reaction?.id).toBe("khusus-satu");

    const other = drawStoryReaction(empty, reactions, "incorrect", "acak", "soal-2");
    expect(other.reaction).toBeNull();
  });

  it("memakai reaksi umum sebagai cadangan tanpa pengulangan lalu berhenti", () => {
    const reactions = [
      reaction("cadangan-a", "correct"),
      reaction("cadangan-b", "correct"),
      reaction("khusus", "correct", ["soal-lain"]),
    ];
    let state: StoryReactionState = { usedReactionIds: [] };
    const ids: string[] = [];

    for (let index = 0; index < 2; index += 1) {
      const drawn = drawStoryReaction(state, reactions, "correct", `benih-${index}`, "soal-1");
      expect(drawn.reaction?.questionIds).toBeUndefined();
      state = drawn.state;
      ids.push(drawn.reaction!.id);
    }
    expect(new Set(ids).size).toBe(2);
    expect(state.usedReactionIds).toHaveLength(2);

    const empty = drawStoryReaction(state, reactions, "correct", "habis", "soal-1");
    expect(empty.reaction).toBeNull();
    expect(empty.state).toEqual(state);
  });
});
