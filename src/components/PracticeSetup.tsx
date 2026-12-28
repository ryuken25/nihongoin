"use client";

import { ArrowRight } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";

import { Button } from "@/components/Button";
import { ExamContentScreen } from "@/components/ExamContentNotice";
import { useExamContent } from "@/components/ExamContentProvider";
import { StationNumber } from "@/components/StationSign";
import { useGuest } from "@/components/GuestProvider";
import { EXAM_INFO, QUESTION_TYPE_META, practiceQuotas, timedSections, type ExamId, type QuestionType } from "@/config/exams";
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
  const types = Object.entries(practiceQuotas[exam]).filter(([, quota]) => (quota ?? 0) > 0);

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
        <label className="flex flex-col gap-2 font-medium">Bagian<select value={section} onChange={(event) => setSection(event.target.value)} className="min-h-13 w-full rounded-lg border-2 border-line bg-surface px-3 font-normal text-ink"><option value="all">Semua bagian</option>{timedSections[exam].map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</select></label>
        <label className="flex flex-col gap-2 font-medium">Jenis soal<select value={type} onChange={(event) => setType(event.target.value)} className="min-h-13 w-full rounded-lg border-2 border-line bg-surface px-3 font-normal text-ink"><option value="all">Semua jenis</option>{types.map(([id]) => <option key={id} value={id}>{QUESTION_TYPE_META[id as QuestionType].label}</option>)}</select></label>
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
