import type { StoryReaction } from "@/content/story-schema";
import { shuffleWithSeed } from "@/lib/seeded-random";

export interface StoryReactionState {
  usedReactionIds: string[];
}

export function drawStoryReaction(
  state: StoryReactionState,
  reactions: readonly StoryReaction[],
  outcome: StoryReaction["outcome"],
  seed: string,
): { state: StoryReactionState; reaction: StoryReaction | null } {
  const used = new Set(state.usedReactionIds);
  const available = reactions.filter(
    (reaction) => reaction.outcome === outcome && !used.has(reaction.id),
  );
  const reaction = shuffleWithSeed(available, seed)[0] ?? null;
  if (!reaction) return { state, reaction: null };
  return {
    state: { usedReactionIds: [...state.usedReactionIds, reaction.id] },
    reaction,
  };
}
