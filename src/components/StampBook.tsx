import type { CSSProperties } from "react";

import { Furigana } from "@/components/Furigana";
import type { LessonStory } from "@/content/story-schema";
import { stripFurigana } from "@/lib/furigana";

function StampMotif({ motif }: { motif: LessonStory["stamp"]["motif"] }) {
  const common = {
    stroke: "currentColor",
    strokeWidth: 4,
    strokeLinecap: "round",
    strokeLinejoin: "round",
  } as const;

  if (motif === "kartu-nama") {
    return (
      <g {...common} aria-hidden>
        <rect x="29" y="27" width="62" height="44" rx="3" />
        <circle cx="43" cy="42" r="5" />
        <path d="M35 59c1-7 5-10 9-10s8 3 9 10M59 39h22M59 49h18M59 59h14" />
      </g>
    );
  }
  if (motif === "koin") {
    return (
      <g {...common} aria-hidden>
        <circle cx="60" cy="47" r="24" />
        <circle cx="60" cy="47" r="17" strokeWidth="2" />
        <path d="M50 36h20M50 44h20M60 36v23M52 47l8-11 8 11" />
      </g>
    );
  }
  if (motif === "kereta") {
    return (
      <g {...common} aria-hidden>
        <rect x="33" y="21" width="54" height="51" rx="13" />
        <path d="M39 34h42M39 50h42M60 34v16M40 57h40M44 72l-6 7M76 72l6 7" />
        <circle cx="45" cy="58" r="3" fill="currentColor" />
        <circle cx="75" cy="58" r="3" fill="currentColor" />
      </g>
    );
  }
  if (motif === "jam") {
    return (
      <g {...common} aria-hidden>
        <circle cx="60" cy="47" r="24" />
        <path d="M60 29v5M60 60v5M42 47h5M73 47h5M60 47V35M60 47l11 6" />
      </g>
    );
  }
  return (
    <g {...common} aria-hidden>
      <path d="M38 62 55 32c2-4 5-4 7 0l20 30c3 6 0 11-6 11H44c-6 0-9-5-6-11Z" />
      <path d="M51 55c0-6 3-10 9-10s9 4 9 10v18H51V55Z" fill="currentColor" fillOpacity="0.18" />
    </g>
  );
}

export function HankoStamp({ story, className = "h-28 w-28" }: { story: LessonStory; className?: string }) {
  const label = stripFurigana(story.stamp.label);
  return (
    <svg
      role="img"
      aria-label={`Stempel ${label}`}
      viewBox="0 0 120 120"
      className={`hanko-stamp shrink-0 ${className}`}
      style={{ "--stamp-ink": story.stamp.inkColor } as CSSProperties}
      fill="none"
    >
      <circle cx="60" cy="60" r="52" stroke="currentColor" strokeWidth="4" />
      <circle cx="60" cy="60" r="46" stroke="currentColor" strokeWidth="1.5" strokeDasharray="3 3" />
      <StampMotif motif={story.stamp.motif} />
      <text
        x="60"
        y="99"
        lang="ja"
        fill="currentColor"
        fontSize={label.length > 4 ? 13 : 17}
        fontWeight="700"
        textAnchor="middle"
        fontFamily="sans-serif"
      >{label}</text>
    </svg>
  );
}

export function StampBook({ story, earnedAt, furigana }: { story: LessonStory; earnedAt: string; furigana: boolean }) {
  return (
    <section aria-labelledby="buku-stempel" className="w-full rounded-[10px] border border-line bg-surface p-4">
      <h2 id="buku-stempel" className="font-display text-xl font-bold">Buku stempel</h2>
      <div className="mt-4 flex items-center gap-4 border-y border-line py-4">
        <HankoStamp story={story} />
        <div className="min-w-0">
          <p className="font-display text-lg font-bold"><Furigana text={story.title} enabled={furigana} /></p>
          <p className="mt-1 text-sm text-ink/70">Stempel didapat {new Intl.DateTimeFormat("id-ID", { dateStyle: "long" }).format(new Date(earnedAt))}.</p>
          <p className="mt-2 text-sm text-ink/70">Stempelmu tetap tersimpan.</p>
        </div>
      </div>
    </section>
  );
}
