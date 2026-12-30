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
import { Sheet, Street, type Stop } from "@/components/Town";
import { LevelCard } from "@/components/WorldPicker";
import { TicketStub } from "@/components/TicketStub";
import { useGuest } from "@/components/GuestProvider";
import { EXAM_INFO, QUESTION_TYPE_META, practiceQuotas, type QuestionType } from "@/config/exams";
import { STATION_NAMES } from "@/config/stations";
import type { LessonChapterListing } from "@/content/lesson-reader";
import { tryoutMinutes } from "@/config/tryout";
import { cn } from "@/lib/cn";
import { studyMinutes } from "@/lib/study-time";
import { makePlannedSession } from "@/lib/planned-session";
import { createSessionSeed, makeActiveSession, selectPracticeQuestions } from "@/lib/practice";
import { canRecall } from "@/lib/recall";
import { LEVEL_PLACES } from "@/config/places";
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
  const [shop, setShop] = useState<ShopId | null>(null);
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
      // Langitnya sudah ada sejak awal, jadi isinya tinggal menyusul di tempat yang sama.
      <ExamContentScreen state={contentState}>
        <div className="-mx-4 -mt-6 overflow-hidden bg-[var(--sky)] px-4 pb-6 pt-5 sm:mx-0 sm:mt-0 sm:rounded-2xl sm:px-6 lg:pt-7 pendek:pt-3">
          <h1 className="text-balance font-judul text-[2rem] leading-[1.2] sm:text-4xl">Mau belajar apa hari ini?</h1>
        </div>
      </ExamContentScreen>
    );
  }

  const answeredIds = state.lastAnsweredAt;
  const types = (Object.keys(practiceQuotas[exam]) as QuestionType[])
    .map((type) => {
      const pool = questions.filter((question) => question.type === type && question.exam === exam);
      return { type, total: pool.length, done: pool.filter((question) => answeredIds[question.id]).length };
    })
    .filter((item) => item.total > 0);
  const nextLevel = visibleChapters.flatMap((chapter) => chapter.levels).find((level) => level.status === "ready" && !state.stamps[level.lessonId]);

  const shops: Stop[] = SHOPS.flatMap((shop) => {
    const items = types.filter((item) => shopOf(item.type) === shop.id);
    if (items.length === 0) return [];
    const done = items.reduce((sum, item) => sum + item.done, 0);
    const total = items.reduce((sum, item) => sum + item.total, 0);
    return [{ id: shop.id, place: shop.place, name: shop.name, note: `${done} dari ${total} soal`, lit: done > 0, onOpen: () => setShop(shop.id) }];
  });
  const writingUnits = writingMaps.flatMap((map) => unitsOfMap(map));
  const written = finishedUnits(state.stamps, writingUnits);
  const kanaStop: Stop = { id: "menulis", place: "shodo", name: "Menulis", note: `${written} dari ${writingUnits.length} deret`, lit: written > 0, onOpen: () => setShop("menulis") };
  const mockStop: Stop = { id: "simulasi", place: "balai", name: "Try out ujian", note: `${tryoutMinutes(exam)} menit`, lit: state.mockHistory.some((entry) => entry.exam === exam), href: "/ujian" };
  const openShop = SHOPS.find((item) => item.id === shop);
  const openTypes = openShop ? types.filter((item) => shopOf(item.type) === openShop.id) : [];

  return (
    <div className="flex min-w-0 flex-col gap-5 sm:gap-6">
      {/* Satu gambar utuh: langit, kereta, lalu jalan yang berisi tempat belajar. */}
      <div className="-mx-4 -mt-6 overflow-hidden bg-[var(--sky)] sm:mx-0 sm:mt-0 sm:rounded-2xl">
        <header className="flex flex-col gap-4 px-4 pb-1 pt-5 sm:px-6 lg:flex-row lg:items-end lg:justify-between lg:pt-7 pendek:pt-3">
          <div className="min-w-0">
            <h1 className="text-balance font-judul text-[2rem] leading-[1.2] sm:text-4xl">Mau belajar apa hari ini?</h1>
            <p className="mt-2 text-ink">Sepuluh soal campur dari {questions.length} soal {EXAM_INFO[exam].name}.</p>
          </div>
          <div className="shrink-0">
            <Button size="lg" className="min-h-16 w-full px-8 text-lg lg:w-auto" onClick={startRandom}>Mulai latihan acak</Button>
            {notice ? <p role="alert" className="mt-3 rounded-lg bg-surface px-3 py-2 text-sm text-wrong">{notice}</p> : null}
          </div>
        </header>
        <StationScene lulu={nextLevel ? undefined : "sambutan"} className="h-44 sm:h-56 lg:h-60 pendek:h-36" />
        {state.activeSession ? <div className="bg-surface px-4 py-5 sm:px-6"><HeldSession session={state.activeSession} title="Sesi masih tersimpan" /></div> : null}
        {visibleChapters.map((chapter) => (
          <Street
            key={chapter.id}
            titleId={`bab-${chapter.id}`}
            title={<Furigana text={chapter.title} enabled={state.settings.furigana} />}
            note="Hidup di Jepang bareng Raka"
            columns="grid-cols-2 md:grid-cols-5"
            stops={chapter.levels.map((level) => {
              const story = contentState.content?.stories.find((item) => item.lessonId === level.lessonId);
              const earned = Boolean(state.stamps[level.lessonId]);
              return {
                id: level.id,
                place: LEVEL_PLACES[level.id] ?? "asrama",
                name: <><Furigana text={level.title} enabled={state.settings.furigana} />{earned ? <span className="sr-only">, stempel didapat</span> : null}</>,
                note: level.status === "ready" ? `${level.cardCount} kartu, ${Math.min(10, level.questionCount)} soal` : "Masih disiapkan",
                lit: earned,
                next: nextLevel?.lessonId === level.lessonId,
                stamp: earned && story ? <span className="block rounded-full bg-[var(--putih)]"><HankoStamp story={story} className="h-15 w-15 -rotate-12" /></span> : undefined,
                href: `/belajar/${chapter.exam}/${chapter.id}/${level.id}`,
                disabled: level.status !== "ready",
              };
            })}
          />
        ))}
        <Street
          titleId="jalur-latihan"
          title={`Jalur ${EXAM_INFO[exam].name}`}
          note="Pilih yang mau kamu kuatkan"
          columns="grid-cols-2 md:grid-cols-3 xl:grid-cols-6"
          stops={kanaFirst ? [kanaStop, ...shops, mockStop] : [...shops, kanaStop, mockStop]}
        />
      </div>

      <div className="grid min-w-0 gap-5 sm:gap-6 md:grid-cols-2 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] xl:items-start">
        <div className="flex min-w-0 flex-col gap-5 sm:gap-6">
          <section aria-labelledby="progres-hari-ini" className="min-w-0 rounded-2xl bg-surface p-5 sm:p-6">
            <h2 id="progres-hari-ini" className="font-judul text-2xl">Progres hari ini</h2>
            <p className="mt-1 text-ink/75">{minutes} dari {target} menit. {activity.answered > 0 ? `${activity.answered} soal dijawab, ${activity.correct} benar.` : writtenToday > 0 ? "" : "Belum ada soal yang dijawab."}{writtenToday > 0 ? ` ${writtenToday} stasiun menulis selesai.` : ""}</p>
            <ProgressBar className="mt-3" value={minutes} max={target} ariaLabel="Progres target harian" />
        {/* Kartu cap mingguan. Hari yang ada latihannya dapat cap merah. */}
        <ol aria-label={`${studyDays} hari belajar minggu ini`} className="mt-5 grid grid-cols-7 divide-x-2 divide-line overflow-hidden rounded-md border-2 border-line bg-surface">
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
              <h2 id="judul-ulangan" className="font-judul text-xl leading-snug">{ticketDate ? `Tiket dari ${ticketDate}` : "Tiket ulangan"}</h2>
              <p className="mt-1 text-sm text-ink/75">{dueIds.length} soal lama sudah waktunya diingat lagi.</p>
            </>
          }>
            {ticket ? <p lang="ja" className="mb-4 line-clamp-3 text-lg leading-loose"><Furigana text={ticket.prompt} enabled={false} /></p> : null}
            <Button variant="secondary" onClick={() => startReview(dueIds)}>Mulai ulangan</Button>
          </TicketStub>
            </section>
          ) : null}
        </div>
        <LevelCard />
      </div>

      {openShop ? (
        <Sheet title={openShop.name} onClose={() => setShop(null)}>
          <ul className="mt-3 divide-y-2 divide-line">
            {openTypes.map((item) => (
              <li key={item.type}>
                <button type="button" onClick={() => startType(item.type)} className="group flex min-h-18 w-full items-center gap-4 py-3 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action">
                  <span className="min-w-0 flex-1">
                    <span className="block font-display text-lg font-extrabold leading-snug group-hover:text-action">{QUESTION_TYPE_META[item.type].label}</span>
                    <span className="mt-0.5 flex flex-wrap gap-x-3 text-sm text-ink/75"><span lang="ja">{STATION_NAMES[item.type]}</span><span>{item.done} dari {item.total} soal</span></span>
                  </span>
                  <TrainMark className="h-7 w-10 shrink-0 text-action" />
                </button>
              </li>
            ))}
          </ul>
        </Sheet>
      ) : null}
      {shop === "menulis" ? <Sheet title="Belajar menulis" onClose={() => setShop(null)}><WritingRows maps={writingMaps} /></Sheet> : null}
    </div>
  );
}

const SHOPS = [
  { id: "kata", place: "toko-buku", name: "Kanji dan kosakata" },
  { id: "bahasa", place: "sekolah", name: "Tata bahasa" },
  { id: "baca", place: "perpustakaan", name: "Membaca" },
  { id: "dengar", place: "radio", name: "Mendengar" },
] as const;

type ShopId = (typeof SHOPS)[number]["id"] | "menulis";

/** Tiap jenis soal dijual di satu toko. */
function shopOf(type: QuestionType): ShopId {
  if (QUESTION_TYPE_META[type].listening) return "dengar";
  if (/^(reading|jft_text|jft_information)/.test(type)) return "baca";
  if (/^(grammar|sentence|jft_conversation|jft_expression)/.test(type)) return "bahasa";
  return "kata";
}


/** Pintu ke latihan menulis: satu baris per jalur, isinya stasiun yang menunggu dikerjakan. */
function WritingRows({ maps }: { maps: WritingMapId[] }) {
  const { state } = useGuest();
  return (
      <ul className="mt-3">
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
  );
}
