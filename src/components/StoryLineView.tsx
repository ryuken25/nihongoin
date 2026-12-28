import { Furigana } from "@/components/Furigana";
import { SpeakerPortrait } from "@/components/SpeakerPortrait";
import { PEMERAN } from "@/config/pemeran";
import type { StoryLine } from "@/content/story-schema";

/** Narator bercerita langsung di halaman. Tokoh lain bicara lewat gelembung. */
export function StoryLineView({ line, furigana }: { line: StoryLine; furigana: boolean }) {
  const spoken = line.speaker !== "narator";
  return (
    <div className="flex min-w-0 items-start gap-3">
      <SpeakerPortrait id={line.speaker} />
      <div className="min-w-0">
        <p className="text-sm font-medium">{PEMERAN[line.speaker].name}</p>
        <div className={spoken ? "mt-1 rounded-lg rounded-tl-none bg-soft px-3 py-2" : "mt-0.5"}>
          <p className="break-words text-ink/85"><Furigana text={line.text} enabled={furigana} /></p>
          {line.translation ? <p className="mt-1 break-words text-sm text-ink/75"><Furigana text={line.translation} enabled={furigana} /></p> : null}
        </div>
      </div>
    </div>
  );
}
