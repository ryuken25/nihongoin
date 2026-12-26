import type { LessonStory } from "@/content/story-schema";

export function HankoStamp({ story }: { story: LessonStory }) {
  return (
    <svg
      role="img"
      aria-label={`Stempel ${story.stamp.label}`}
      viewBox="0 0 120 120"
      className="h-28 w-28 shrink-0"
      style={{ color: story.stamp.inkColor }}
      fill="none"
    >
      <circle cx="60" cy="60" r="52" stroke="currentColor" strokeWidth="4" />
      <circle cx="60" cy="60" r="46" stroke="currentColor" strokeWidth="1.5" strokeDasharray="3 3" />
      <path d="M40 59 57 34c2-3 5-3 7 0l17 25c3 5 0 10-5 10H45c-6 0-9-5-5-10Z" stroke="currentColor" strokeWidth="3" strokeLinejoin="round" />
      <path d="M52 57c0-5 3-9 8-9s8 4 8 9v12H52V57Z" fill="currentColor" opacity="0.2" stroke="currentColor" strokeWidth="2" />
      <text x="60" y="91" fill="currentColor" fontSize="17" fontWeight="700" textAnchor="middle" fontFamily="sans-serif">{story.stamp.label}</text>
    </svg>
  );
}

export function StampBook({ story, earnedAt }: { story: LessonStory; earnedAt: string }) {
  return (
    <section aria-labelledby="buku-stempel" className="w-full rounded-[10px] border border-line bg-surface p-4">
      <h2 id="buku-stempel" className="font-display text-xl font-bold">Buku stempel</h2>
      <div className="mt-4 flex items-center gap-4 border-y border-line py-4">
        <HankoStamp story={story} />
        <div className="min-w-0">
          <p className="font-display text-lg font-bold">{story.title}</p>
          <p className="mt-1 text-sm text-ink/70">Stempel didapat {new Intl.DateTimeFormat("id-ID", { dateStyle: "long" }).format(new Date(earnedAt))}.</p>
          <p className="mt-2 text-sm text-ink/70">Stempelmu tetap tersimpan.</p>
        </div>
      </div>
    </section>
  );
}
