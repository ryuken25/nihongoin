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
  questionId?: string,
): { state: StoryReactionState; reaction: StoryReaction | null } {
  const used = new Set(state.usedReactionIds);
  const targeted = reactions.filter(
    (reaction) => reaction.outcome === outcome && reaction.questionIds?.includes(questionId ?? ""),
  );
  const fallback = reactions.filter(
    (reaction) => reaction.outcome === outcome && !reaction.questionIds && !used.has(reaction.id),
  );
  const reaction = shuffleWithSeed(targeted, `${seed}:soal`)[0]
    ?? shuffleWithSeed(fallback, `${seed}:cadangan`)[0]
    ?? null;
  if (!reaction) return { state, reaction: null };
  return {
    state: reaction.questionIds
      ? state
      : { usedReactionIds: [...state.usedReactionIds, reaction.id] },
    reaction,
  };
}
