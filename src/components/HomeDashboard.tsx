"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useSyncExternalStore } from "react";

import { Button } from "@/components/Button";
import { ExamContentScreen } from "@/components/ExamContentNotice";
import { useExamContent } from "@/components/ExamContentProvider";
import { Furigana } from "@/components/Furigana";
import { HeldSession } from "@/components/HeldSession";
import { TrainMark } from "@/components/LinePicker";
import { ProgressBar } from "@/components/ProgressBar";
import { HankoStamp } from "@/components/StampBook";
import { StationScene } from "@/components/StationScene";
import { StationNumber } from "@/components/StationSign";
import { TicketStub } from "@/components/TicketStub";
import { useGuest } from "@/components/GuestProvider";
import { EXAM_INFO, QUESTION_TYPE_META, practiceQuotas, type QuestionType } from "@/config/exams";
import { STATION_NAMES } from "@/config/stations";
import type { LessonChapterListing } from "@/content/lesson-reader";
import { cn } from "@/lib/cn";
import { studyMinutes } from "@/lib/study-time";
import { makePlannedSession } from "@/lib/planned-session";
import { createSessionSeed, makeActiveSession, selectPracticeQuestions } from "@/lib/practice";
import { canRecall } from "@/lib/recall";
import { addDaysToDateKey, isReviewDue, toLocalDateKey } from "@/lib/review";
import { finishedUnits, isStudyDay, kanaComesFirst, kanjiMapOf, nextWritingUnit, storedWritingTimes, unitsOfMap, writingTimesOf, writingUnitsOn, type WritingMapId } from "@/lib/writing-progress";

const WEEK = [
  { id: "Senin", kanji: "月" },
  { id: "Selasa", kanji: "火" },
  { id: "Rabu", kanji: "水" },
  { id: "Kamis", kanji: "木" },
  { id: "Jumat", kanji: "金" },
  { id: "Sabtu", kanji: "土" },
  { id: "Minggu", kanji: "日" },
] as const;

function formatTicketDate(iso: string): string {
  return new Intl.DateTimeFormat("id-ID", { weekday: "long", day: "numeric", month: "long" }).format(new Date(iso));
}

/** Waktu menulis hanya berubah di halaman menulis, jadi cukup dibaca saat halaman ini dibuka. */
const ignoreChanges = () => () => undefined;

export function HomeDashboard({ chapters }: { chapters: LessonChapterListing[] }) {
  const router = useRouter();
  const { state, updateGuest } = useGuest();
  const contentState = useExamContent();
  const [notice, setNotice] = useState<string | null>(null);
  const exam = state.onboarding.exam;
  const questions = contentState.content?.questions ?? [];
  const today = toLocalDateKey(new Date());
  const activity = state.activity[today] ?? { answered: 0, correct: 0 };
  const writingTimes = useSyncExternalStore(ignoreChanges, storedWritingTimes, () => null);
  const minutes = studyMinutes([...state.practiceAttempts, ...writingTimesOf(writingTimes)], today);
  const target = state.onboarding.targetMinutes ?? 5;
  const dueIds = Object.entries(state.reviews)
    .filter(([, review]) => isReviewDue(review, today))
    .map(([id]) => id)
    .filter((id) => questions.some((question) => question.id === id && question.exam === exam));
  const ticket = questions.find((question) => dueIds.includes(question.id) && canRecall(question));
  const ticketDate = ticket ? formatTicketDate(state.reviews[ticket.id]!.lastReviewedAt) : null;
  const daysSinceMonday = (new Date().getDay() + 6) % 7;
  const weekDays = Array.from({ length: daysSinceMonday + 1 }, (_, index) =>
    addDaysToDateKey(today, index - daysSinceMonday),
  );
  const studyDays = weekDays.filter((day) => isStudyDay(state, day)).length;
  const writtenToday = writingUnitsOn(state.stamps, today);
  const kanaFirst = kanaComesFirst(exam, state.stamps);
  const writingMaps: WritingMapId[] = [...(kanaFirst ? ["kana" as const] : []), kanjiMapOf(exam, state.stamps)];
  const visibleChapters = chapters.filter((chapter) => chapter.exam === exam);

  function startRandom() {
    const session = makePlannedSession(state, questions, "random");
    if (!session) {
      setNotice("Soal latihan acak untuk ujian ini belum cukup.");
      return;
    }
    updateGuest((current) => ({ ...current, activeSession: session }));
    router.push("/latihan/sesi");
  }

  function startType(type: QuestionType) {
    const seed = createSessionSeed();
    const selected = selectPracticeQuestions(questions, {
      exam,
      count: 10,
      type,
      seed,
      todayKey: today,
      reviews: state.reviews,
      lastAnsweredAt: state.lastAnsweredAt,
    });
    const session = makeActiveSession(selected, exam, false, seed);
    if (!session) return;
    updateGuest((current) => ({ ...current, activeSession: session }));
    router.push("/latihan/sesi");
  }

  function startReview(questionIds: string[]) {
    const seed = createSessionSeed();
    const selected = selectPracticeQuestions(questions, {
      exam,
      count: 20,
      questionIds,
      seed,
      todayKey: today,
      reviews: state.reviews,
      lastAnsweredAt: state.lastAnsweredAt,
    });
    // Soal yang tercetak di tiket muncul paling dulu.
    const ordered = [...selected].sort((left, right) => Number(right.id === ticket?.id) - Number(left.id === ticket?.id));
    const session = makeActiveSession(ordered, exam, false, seed);
    if (!session) return;
    updateGuest((current) => ({ ...current, activeSession: { ...session, recall: true } }));
    router.push("/latihan/sesi");
  }

  if (!contentState.content) {
    return (
      <ExamContentScreen state={contentState}>
        <h1 className="font-display text-3xl font-extrabold sm:text-4xl">Mau belajar apa hari ini?</h1>
      </ExamContentScreen>
    );
  }

  const line = exam === "jft" ? "JFT" : exam.toUpperCase();
  const answeredIds = state.lastAnsweredAt;
  const types = (Object.keys(practiceQuotas[exam]) as QuestionType[])
    .map((type) => {
      const pool = questions.filter((question) => question.type === type && question.exam === exam);
      return { type, total: pool.length, done: pool.filter((question) => answeredIds[question.id]).length };
    })
    .filter((item) => item.total > 0);
  const chapterStories = visibleChapters
    .flatMap((chapter) => chapter.levels)
    .flatMap((level) => contentState.content?.stories.find((story) => story.lessonId === level.lessonId) ?? []);
  const earnedCount = chapterStories.filter((story) => state.stamps[story.lessonId]).length;
  const nextLevel = visibleChapters.flatMap((chapter) => chapter.levels).find((level) => level.status === "ready" && !state.stamps[level.lessonId]);

  return (
    <div className="flex min-w-0 flex-col gap-6 sm:gap-9 xl:grid xl:grid-cols-[minmax(0,1fr)_19rem] xl:grid-rows-[auto_auto_1fr] xl:gap-x-10">
      <header className="-mx-4 -mt-6 sm:mx-0 sm:mt-0 xl:col-span-2">
        <StationScene lulu="sambutan" mountainShift={150} className="h-[min(18rem,36dvh)] min-h-48 sm:rounded-lg lg:h-80 pendek:h-40 pendek:min-h-0">
          <h1 className="papan-judul max-w-[17rem] px-4 pt-5 font-display text-3xl font-extrabold leading-tight sm:text-4xl pendek:text-2xl">Mau belajar apa hari ini?</h1>
        </StationScene>
      </header>

      <div className="flex min-w-0 flex-col gap-9">
      {state.activeSession ? <HeldSession session={state.activeSession} title="Sesi masih tersimpan" /> : null}

      <section aria-labelledby="latihan-acak">
        <h2 id="latihan-acak" className="font-display text-2xl font-extrabold">Latihan acak</h2>
        <p className="mt-1 text-ink/75">Sepuluh soal campur dari {questions.length} soal {EXAM_INFO[exam].name}.</p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <Button size="lg" className="min-h-16 text-lg" onClick={startRandom}>Mulai latihan acak</Button>
          <Button size="lg" className="sm:min-h-16" variant="secondary" onClick={() => router.push("/ujian")}>Coba simulasi mini</Button>
        </div>
        {notice ? <p role="alert" className="mt-3 text-sm text-wrong">{notice}</p> : null}
      </section>
      </div>

      <aside aria-label="Hari ini" className="flex min-w-0 flex-col gap-9 xl:sticky xl:top-8 xl:row-span-2 xl:gap-8 xl:self-start">
      <section aria-labelledby="progres-hari-ini" className="grid gap-x-10 gap-y-5 sm:grid-cols-2 sm:items-end xl:grid-cols-1">
        <div className="min-w-0">
          <h2 id="progres-hari-ini" className="font-display text-2xl font-extrabold xl:text-xl">Progres hari ini</h2>
          <p className="mt-1 text-ink/75">{minutes} dari {target} menit. {activity.answered > 0 ? `${activity.answered} soal dijawab, ${activity.correct} benar.` : writtenToday > 0 ? "" : "Belum ada soal yang dijawab."}{writtenToday > 0 ? ` ${writtenToday} stasiun menulis selesai.` : ""}</p>
          <ProgressBar className="mt-3" value={minutes} max={target} ariaLabel="Progres target harian" />
        </div>
        {/* Kartu cap mingguan. Hari yang ada latihannya dapat cap merah. */}
        <ol aria-label={`${studyDays} hari belajar minggu ini`} className="grid grid-cols-7 divide-x-2 divide-line overflow-hidden rounded-md border-2 border-line bg-surface">
          {WEEK.map((day, index) => {
            const key = weekDays[index];
            const studied = key ? isStudyDay(state, key) : false;
            const isToday = index === daysSinceMonday;
            return (
              <li key={day.id} aria-label={`${day.id}${studied ? ", belajar" : ""}`}>
                <span aria-hidden lang="ja" className={cn("block py-1 text-center text-sm font-bold leading-none", isToday ? "bg-action text-action-contrast" : "bg-soft text-ink/75")}>{day.kanji}</span>
                <span aria-hidden className="flex h-10 items-center justify-center">
                  {studied ? <span lang="ja" className={cn("flex h-8 w-8 items-center justify-center rounded-full border-2 border-wrong font-display text-sm font-extrabold leading-none text-wrong", index % 2 ? "rotate-6" : "-rotate-12")}>済</span> : null}
                </span>
              </li>
            );
          })}
        </ol>
      </section>

      {dueIds.length > 0 ? (
        <section aria-labelledby="judul-ulangan">
          <TicketStub top={
            <>
              <h2 id="judul-ulangan" className="font-display text-xl font-extrabold leading-snug">{ticketDate ? `Tiket dari ${ticketDate}` : "Tiket ulangan"}</h2>
              <p className="mt-1 text-sm text-ink/75">{dueIds.length} soal lama sudah waktunya diingat lagi.</p>
            </>
          }>
            {ticket ? <p lang="ja" className="mb-4 line-clamp-3 text-lg leading-loose"><Furigana text={ticket.prompt} enabled={false} /></p> : null}
            <Button variant="secondary" onClick={() => startReview(dueIds)}>Mulai ulangan</Button>
          </TicketStub>
        </section>
      ) : null}

      {chapterStories.length > 0 ? (
        <section aria-labelledby="stempel-beranda" className="hidden xl:block">
          <h2 id="stempel-beranda" className="font-display text-xl font-extrabold">Stempelmu</h2>
          <p className="mt-1 text-sm text-ink/70">{earnedCount} dari {chapterStories.length} stasiun Raka sudah distempel.</p>
          <ul className="mt-4 grid grid-cols-3 gap-3">
            {chapterStories.map((story, index) => <li key={story.id} className="flex items-center justify-center">{state.stamps[story.lessonId] ? <HankoStamp story={story} className="h-20 w-20 -rotate-6" /> : <span aria-label={`Stasiun ${index + 1} belum distempel`} role="img" className="flex h-18 w-18 items-center justify-center rounded-full border-2 border-dashed border-line font-display font-bold text-ink/70">{String(index + 1).padStart(2, "0")}</span>}</li>)}
          </ul>
        </section>
      ) : null}
      </aside>

      <div className="flex min-w-0 flex-col gap-9">
      {kanaFirst ? <WritingRows maps={writingMaps} /> : null}
      {visibleChapters.map((chapter) => (
        <section key={chapter.id} aria-labelledby={`bab-${chapter.id}`}>
          <h2 id={`bab-${chapter.id}`} className="font-display text-2xl font-extrabold"><Furigana text={chapter.title} enabled={state.settings.furigana} /></h2>
          <p className="mt-1 text-ink/75">Hidup di Jepang bareng Raka.</p>
          <ol className="mt-4">
            {chapter.levels.map((level, index) => {
              const number = String(index + 1).padStart(2, "0");
              const isNext = nextLevel?.lessonId === level.lessonId;
              const story = contentState.content?.stories.find((item) => item.lessonId === level.lessonId);
              const content = (
                <>
                  <StationNumber line="R" number={number} className={cn("relative z-10", isNext && "station-next", level.status !== "ready" && "border-line")} />
                  <span className="min-w-0 flex-1">
                    <Furigana text={level.title} enabled={state.settings.furigana} className="block font-display text-lg font-bold" />
                    <span className="mt-0.5 block text-sm text-ink/70">
                      {level.status === "ready" ? `${level.cardCount} kartu, ${Math.min(10, level.questionCount)} soal` : "Masih disiapkan"}
                    </span>
                    {state.stamps[level.lessonId] ? <span className="sr-only">Stempel didapat</span> : null}
                  </span>
                  {state.stamps[level.lessonId] && story ? <span aria-hidden><HankoStamp story={story} className="h-16 w-16 -rotate-12" /></span> : isNext ? <TrainMark className="h-9 w-12 shrink-0 text-action" /> : null}
                </>
              );
              return (
                <li key={level.id} className="relative">
                  {index < chapter.levels.length - 1 ? <span aria-hidden className="absolute bottom-[-2.500rem] left-[1.125rem] top-10 w-3 bg-action" /> : null}
                  {level.status === "ready"
                    ? <Link href={`/belajar/${chapter.exam}/${chapter.id}/${level.id}`} className="flex min-h-20 items-center gap-4 rounded-lg py-2 pr-3 hover:bg-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action">{content}</Link>
                    : <div className="flex min-h-20 items-center gap-4 py-2 pr-3 text-ink/70">{content}</div>}
                </li>
              );
            })}
          </ol>
        </section>
      ))}

      {kanaFirst ? null : <WritingRows maps={writingMaps} />}

      <section aria-labelledby="jalur-latihan">
        <h2 id="jalur-latihan" className="font-display text-2xl font-extrabold">Jalur {EXAM_INFO[exam].name}</h2>
        <p className="mt-1 text-ink/75">Tiap stasiun satu jenis soal. Pilih yang mau kamu kuatkan.</p>
        <ol className="mt-4 sm:columns-2 sm:gap-8">
          {types.map((item, index) => (
            <li key={item.type} className="relative break-inside-avoid">
              {index < types.length - 1 ? <span aria-hidden className={cn("absolute bottom-[-2.500rem] left-[1.125rem] top-10 w-3 bg-action", index === Math.ceil(types.length / 2) - 1 && "sm:hidden")} /> : null}
              <button type="button" onClick={() => startType(item.type)} className="flex min-h-20 w-full items-center gap-4 rounded-lg py-2 pr-3 text-left hover:bg-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action">
                <StationNumber line={line} number={String(index + 1).padStart(2, "0")} className="relative z-10" />
                <span className="min-w-0 flex-1">
                  <span className="block font-display text-lg font-bold leading-snug">{QUESTION_TYPE_META[item.type].label}</span>
                  <span className="mt-0.5 flex flex-wrap gap-x-3 text-sm text-ink/70"><span lang="ja">{STATION_NAMES[item.type]}</span><span>{item.done} dari {item.total} soal</span></span>
                </span>
              </button>
            </li>
          ))}
        </ol>
      </section>
      </div>
    </div>
  );
}

/** Pintu ke latihan menulis: satu baris per jalur, isinya stasiun yang menunggu dikerjakan. */
function WritingRows({ maps }: { maps: WritingMapId[] }) {
  const { state } = useGuest();
  return (
    <section aria-labelledby="belajar-menulis">
      <h2 id="belajar-menulis" className="font-display text-2xl font-extrabold">Belajar menulis</h2>
      <ul className="mt-2">
        {maps.map((map) => {
          const units = unitsOfMap(map);
          const next = nextWritingUnit(state.stamps, units);
          const finished = finishedUnits(state.stamps, units);
          return (
            <li key={map} data-line={map}>
              <Link href={`/menulis/${map}`} prefetch={false} className="flex min-h-18 items-center gap-4 rounded-lg py-2 pr-3 hover:bg-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action">
                <StationNumber line={map === "kana" ? "あ" : map.toUpperCase()} />
                <span className="min-w-0 flex-1">
                  <span className="block font-display text-lg font-bold leading-snug">{map === "kana" ? "Hiragana dan katakana" : `Kanji ${map.toUpperCase()}`}</span>
                  <span className="mt-0.5 block text-sm text-ink/75">{next ? <>{finished > 0 ? "Berikutnya" : "Mulai dari"} <span lang="ja">{next.chars.slice(0, 5)}</span></> : "Semua stasiun sudah dicap"}</span>
                </span>
                <span className="shrink-0 text-sm font-bold tabular-nums"><span aria-hidden>{finished}/{units.length}</span><span className="sr-only">{finished} dari {units.length} stasiun selesai</span></span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
