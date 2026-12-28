"use client";

import { ArrowRight } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";

import { Button } from "@/components/Button";
import { ExamContentScreen } from "@/components/ExamContentNotice";
import { useExamContent } from "@/components/ExamContentProvider";
import { LinePicker, type LineStop } from "@/components/LinePicker";
import { StationNumber } from "@/components/StationSign";
import { useGuest } from "@/components/GuestProvider";
import { EXAM_INFO, QUESTION_TYPE_META, practiceQuotas, timedSections, type ExamId, type QuestionType } from "@/config/exams";
import { STATION_NAMES } from "@/config/stations";
import type { Question } from "@/content/schema";
import { createSessionSeed, makeActiveSession, selectPracticeQuestions } from "@/lib/practice";
import { toLocalDateKey } from "@/lib/review";

export function PracticeSetup() {
  const { state } = useGuest();
  const contentState = useExamContent();
  if (!contentState.content) return <ExamContentScreen state={contentState}><h1 className="font-display text-3xl font-extrabold">Atur latihan</h1></ExamContentScreen>;
  return <PracticeSetupForm key={state.onboarding.exam} questions={contentState.content.questions} exam={state.onboarding.exam} />;
}

function PracticeSetupForm({ questions, exam }: { questions: Question[]; exam: ExamId }) {
  const router = useRouter();
  const { state, updateGuest } = useGuest();
  // Hasil simulasi menautkan ke sini dengan ?bagian=, supaya bagian yang lemah langsung terpilih.
  const [section, setSection] = useState(() => {
    const wanted = new URLSearchParams(window.location.search).get("bagian");
    return timedSections[exam].some((item) => item.id === wanted) ? wanted! : "all";
  });
  const [type, setType] = useState("all");
  const [count, setCount] = useState(5);
  const [seed] = useState(createSessionSeed);
  const todayKey = toLocalDateKey(new Date());

  const selected = useMemo(() => selectPracticeQuestions(questions, {
    exam,
    count,
    section: section === "all" ? undefined : section,
    type: type === "all" ? undefined : (type as QuestionType),
    seed,
    todayKey,
    reviews: state.reviews,
    lastAnsweredAt: state.lastAnsweredAt,
  }), [count, exam, questions, section, type, seed, todayKey, state.reviews, state.lastAnsweredAt]);
  const available = questions.filter((question) => question.exam === exam
    && (section === "all" || question.timedSection === section)
    && (type === "all" || question.type === type)).length;
  const badge = EXAM_INFO[exam].shortName;
  const sectionStops: LineStop[] = [
    { id: "all", badge, name: "Semua bagian" },
    ...timedSections[exam].map((item, index) => ({ id: item.id, badge: String(index + 1), name: item.label })),
  ];
  const typeStops: LineStop[] = [
    { id: "all", badge, name: "Semua jenis" },
    ...typesIn(section).map((id, index) => ({ id, badge: String(index + 1), name: QUESTION_TYPE_META[id].label, japanese: STATION_NAMES[id] })),
  ];

  /** Jenis soal yang memang ada di bagian itu, supaya tidak ada pilihan yang berujung kosong. */
  function typesIn(wanted: string): QuestionType[] {
    return (Object.entries(practiceQuotas[exam]) as Array<[QuestionType, number | undefined]>)
      .filter(([id, quota]) => (quota ?? 0) > 0 && questions.some((question) => question.exam === exam && question.type === id && (wanted === "all" || question.timedSection === wanted)))
      .map(([id]) => id);
  }

  function chooseSection(next: string) {
    setSection(next);
    if (type !== "all" && !typesIn(next).includes(type as QuestionType)) setType("all");
  }

  function start() {
    const session = makeActiveSession(selected, exam, false, seed);
    if (!session) return;
    updateGuest((current) => ({ ...current, activeSession: session }));
    router.push("/latihan/sesi");
  }

  return (
    <div className="flex min-w-0 flex-col gap-6 lg:gap-8">
      <header><h1 className="font-display text-3xl font-extrabold">Atur latihan</h1><p className="mt-2 text-ink/70">Pilih sendiri soal {EXAM_INFO[exam].name} yang mau kamu kerjakan.</p></header>
      {state.activeSession ? <section className="rounded-lg border-2 border-action bg-surface p-4"><h2 className="font-display text-lg font-bold">Ada sesi yang belum selesai</h2><Button variant="secondary" className="mt-3" onClick={() => router.push("/latihan/sesi")}>Lanjutkan sesi</Button></section> : null}
      <div className="grid min-w-0 gap-6 lg:grid-cols-[minmax(0,1fr)_18rem] lg:gap-10 xl:grid-cols-[minmax(0,1fr)_21rem]">
      <div className="flex min-w-0 flex-col gap-5">
        <SetupPicker label="Bagian" title="Mau latihan bagian mana?" stops={sectionStops} value={section} onChange={chooseSection} />
        <SetupPicker label="Jenis soal" title="Turun di stasiun mana?" stops={typeStops} value={type} onChange={setType} />
        <fieldset><legend className="font-medium">Jumlah soal</legend><div className="mt-2 grid grid-cols-3 gap-2">{[5, 10, 20].map((value) => <button key={value} type="button" aria-pressed={count === value} onClick={() => setCount(value)} className={`press-light min-h-13 rounded-lg border-2 px-3 font-bold ${count === value ? "border-action bg-action text-action-contrast" : "border-line bg-surface"}`}>{value} soal</button>)}</div></fieldset>
      </div>
      <section aria-labelledby="tiket-latihan" className="overflow-hidden rounded-lg border-2 border-line bg-surface lg:self-start">
        <div className="flex items-center gap-4 border-b-2 border-dashed border-line p-4">
          <StationNumber line={exam === "jft" ? "JFT" : exam.toUpperCase()} number={String(selected.length)} size="lg" />
          <h2 id="tiket-latihan" className="font-display text-xl font-extrabold">Tiket latihanmu</h2>
        </div>
        <div className="p-4">
          <p className="text-sm text-ink/70">{available} soal tersedia untuk pilihan ini. Kamu akan mengerjakan {selected.length} soal.</p>
          <Button size="lg" className="mt-4 w-full" disabled={selected.length === 0} onClick={start}>Mulai latihan <ArrowRight aria-hidden size={20} /></Button>
        </div>
      </section>
      </div>
    </div>
  );
}

function SetupPicker({ label, title, stops, value, onChange }: { label: string; title: string; stops: LineStop[]; value: string; onChange: (id: string) => void }) {
  const current = stops.find((stop) => stop.id === value) ?? stops[0]!;
  return (
    <div>
      <p className="font-medium">{label}</p>
      <LinePicker label={label} title={title} stops={stops} value={value} onChange={onChange} className="mt-2 flex min-h-16 w-full items-center gap-3 border-b-[6px] border-action bg-soft px-3 py-2 text-left">
        <StationNumber line={current.badge} />
        <span className="min-w-0 flex-1 break-words font-display text-lg font-extrabold leading-snug">{current.name}</span>
        <span className="shrink-0 font-bold text-action underline underline-offset-4">Ganti</span>
      </LinePicker>
    </div>
  );
}
