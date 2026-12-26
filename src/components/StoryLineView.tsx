import { SpeakerPortrait } from "@/components/SpeakerPortrait";
import { PEMERAN } from "@/config/pemeran";
import type { StoryLine } from "@/content/story-schema";

export function StoryLineView({ line }: { line: StoryLine }) {
  return (
    <div className="flex min-w-0 items-start gap-3">
      <SpeakerPortrait id={line.speaker} />
      <div className="min-w-0">
        <p className="text-sm font-medium">{line.speaker === "tanaka" ? "Pak Tanaka" : PEMERAN[line.speaker].name}</p>
        <p className="mt-1 break-words text-ink/80">{line.text}</p>
        {line.translation ? <p className="mt-1 break-words text-sm text-ink/65">{line.translation}</p> : null}
      </div>
    </div>
  );
}
