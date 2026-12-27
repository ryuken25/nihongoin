import { Furigana } from "@/components/Furigana";
import { SpeakerPortrait } from "@/components/SpeakerPortrait";
import { PEMERAN } from "@/config/pemeran";
import type { StoryLine } from "@/content/story-schema";

export function StoryLineView({ line, furigana }: { line: StoryLine; furigana: boolean }) {
  return (
    <div className="flex min-w-0 items-start gap-3">
      <SpeakerPortrait id={line.speaker} />
      <div className="min-w-0">
        <p className="text-sm font-medium">{PEMERAN[line.speaker].name}</p>
        <p className="mt-1 break-words text-ink/80"><Furigana text={line.text} enabled={furigana} /></p>
        {line.translation ? <p className="mt-1 break-words text-sm text-ink/65"><Furigana text={line.translation} enabled={furigana} /></p> : null}
      </div>
    </div>
  );
}
