"use client";

import { ArrowLeft, ArrowRight, Check } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { Button } from "@/components/Button";
import { ExamContentNotice } from "@/components/ExamContentNotice";
import { useExamContent } from "@/components/ExamContentProvider";
import { Furigana } from "@/components/Furigana";
import { Lulu } from "@/components/Lulu";
import { useGuest } from "@/components/GuestProvider";
import { useAccount } from "@/components/AccountProvider";
import { brand } from "@/config/brand";
import { EXAM_IDS, EXAM_INFO, type ExamId } from "@/config/exams";
import {
  LEVEL_CHECK_QUESTIONS,
  suggestExam,
} from "@/config/level-check";
import type { DailyTarget } from "@/lib/guest";
import { makeActiveSession, selectFirstPracticeQuestions } from "@/lib/practice";

const examChoices: Array<{ id: ExamId | "unknown"; label: string }> = [
  ...EXAM_IDS.map((id) => ({ id, label: EXAM_INFO[id].name })),
  { id: "unknown", label: "Belum tahu levelku" },
];

export function Onboarding() {
  const router = useRouter();
  const { state, updateGuest } = useGuest();
  const { capabilities, loading: accountLoading, user } = useAccount();
  const [notice, setNotice] = useState<string | null>(null);
  const { onboarding } = state;
  const step = onboarding.step;
  const practiceExam = onboarding.suggestedExam ?? onboarding.exam;
  const contentState = useExamContent(
    practiceExam,
    step === "start" || (step === "level_check" && Boolean(onboarding.suggestedExam)),
  );

  function goBack(target: "welcome" | "exam" | "target" | "start") {
    setNotice(null);
    updateGuest((current) => ({
      ...current,
      onboarding: { ...current.onboarding, step: target },
    }));
  }

  function leaveForDashboard() {
    updateGuest((current) => ({
      ...current,
      onboarding: { ...current.onboarding, step: "complete" },
    }));
    router.push("/belajar");
  }

  function startFirstPractice(exam: ExamId) {
    const questions = contentState.content?.questions ?? [];
    const selected = selectFirstPracticeQuestions(questions, exam);
    const session = makeActiveSession(selected, exam, true);
    if (!session) {
      setNotice(contentState.loading
        ? "Soal masih dimuat. Tunggu sebentar, lalu coba lagi."
        : "Soal untuk ujian ini belum bisa dimuat. Coba lagi dari tombol di atas.");
      return;
    }
    updateGuest((current) => ({
      ...current,
      onboarding: { ...current.onboarding, exam, step: "start" },
      activeSession: session,
    }));
    router.push("/latihan/sesi");
  }

  if (step === "level_check") {
    if (onboarding.suggestedExam) {
      const suggested = onboarding.suggestedExam;
      return (
        <div className="mx-auto flex w-full max-w-3xl flex-col gap-5 px-4 py-10">
          <p className="text-sm font-medium text-action">Cek level selesai</p>
          <h1 className="font-display text-3xl font-bold">Saran mulai dari {EXAM_INFO[suggested].name}</h1>
          <p className="text-ink/75">Ini saran belajar dari 12 soal, bukan penilaian resmi atau prediksi kelulusan.</p>
          <ExamContentNotice state={contentState} />
          <Button size="lg" disabled={!contentState.content} onClick={() => startFirstPractice(suggested)}>
            Mulai latihan pertama <ArrowRight aria-hidden size={20} />
          </Button>
          <Button variant="secondary" onClick={leaveForDashboard}>Simpan dan keluar</Button>
          <Button variant="ghost" onClick={() => updateGuest((current) => ({
            ...current,
            onboarding: { ...current.onboarding, suggestedExam: null, levelCheckIndex: LEVEL_CHECK_QUESTIONS.length - 1 },
          }))}>
            <ArrowLeft aria-hidden size={18} /> Kembali ke soal terakhir
          </Button>
        </div>
      );
    }

    const index = Math.min(onboarding.levelCheckIndex, LEVEL_CHECK_QUESTIONS.length - 1);
    const question = LEVEL_CHECK_QUESTIONS[index];
    if (!question) {
      return null;
    }
    const selected = onboarding.levelCheckAnswers[index];
    return (
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-5 px-4 py-8">
        <div className="flex items-center justify-between gap-3">
          <Button variant="ghost" className="px-2" onClick={() => {
            if (index === 0) {
              goBack("start");
            } else {
              updateGuest((current) => ({ ...current, onboarding: { ...current.onboarding, levelCheckIndex: index - 1 } }));
            }
          }}><ArrowLeft aria-hidden size={18} /> Kembali</Button>
          <Button variant="ghost" className="px-2" onClick={leaveForDashboard}>Simpan dan keluar</Button>
        </div>
        <p className="text-sm text-ink/70">Cek level, soal {index + 1} dari {LEVEL_CHECK_QUESTIONS.length}</p>
        <h1 className="font-display text-xl font-bold"><Furigana text={question.prompt} enabled={false} /></h1>
        <div className="flex flex-col gap-2" role="group" aria-label="Pilihan cek level">
          {question.choices.map((choice, choiceIndex) => (
            <button key={choice} type="button" aria-pressed={selected === choiceIndex} onClick={() => updateGuest((current) => {
              const answers = [...current.onboarding.levelCheckAnswers];
              answers[index] = choiceIndex;
              return { ...current, onboarding: { ...current.onboarding, levelCheckAnswers: answers } };
            })} className={`min-h-11 rounded-[10px] border px-4 py-3 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action ${selected === choiceIndex ? "border-action bg-surface font-semibold" : "border-line bg-surface"}`}>
              <span lang="ja">{choiceIndex + 1}. <Furigana text={choice} enabled={false} /></span>
            </button>
          ))}
        </div>
        <Button disabled={selected === undefined} onClick={() => updateGuest((current) => {
          if (index === LEVEL_CHECK_QUESTIONS.length - 1) {
            return { ...current, onboarding: { ...current.onboarding, suggestedExam: suggestExam(current.onboarding.levelCheckAnswers) } };
          }
          return { ...current, onboarding: { ...current.onboarding, levelCheckIndex: index + 1 } };
        })}>{index === LEVEL_CHECK_QUESTIONS.length - 1 ? "Lihat saran" : "Soal berikutnya"}<ArrowRight aria-hidden size={18} /></Button>
      </div>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-10">
      {step !== "welcome" ? (
        <Button variant="ghost" className="self-start" onClick={() => goBack(step === "exam" ? "welcome" : step === "target" ? "exam" : "target")}>
          <ArrowLeft aria-hidden size={18} /> Kembali
        </Button>
      ) : null}

      {step === "welcome" ? (
        <>
          <Lulu scene="sambutan" />
          <div className="flex flex-col gap-3">
            <p className="text-sm font-medium text-action">Belajar bahasa Jepang, sedikit demi sedikit</p>
            <h1 className="font-display text-4xl font-bold">{brand.name}</h1>
            <p className="text-lg text-ink/75">Soal latihan JLPT dan JFT-Basic dengan pembahasan berbahasa Indonesia.</p>
          </div>
          <Button size="lg" onClick={() => updateGuest((current) => ({ ...current, onboarding: { ...current.onboarding, step: "exam" } }))}>
            Mulai belajar <ArrowRight aria-hidden size={20} />
          </Button>
          {!accountLoading && !user && (capabilities.email || capabilities.google) ? <Button variant="secondary" onClick={() => router.push("/masuk")}>Aku sudah punya akun</Button> : null}
        </>
      ) : null}

      {step === "exam" ? (
        <>
          <div><p className="mb-2 text-sm text-action">Langkah 1 dari 3</p><h1 className="font-display text-3xl font-bold">Mau belajar apa?</h1></div>
          <div className="grid gap-2 sm:grid-cols-2">
            {examChoices.map((choice) => (
              <button key={choice.id} type="button" onClick={() => updateGuest((current) => ({
                ...current,
                onboarding: { ...current.onboarding, exam: choice.id === "unknown" ? "n5" : choice.id, unknownLevel: choice.id === "unknown", step: "target" },
              }))} className="flex min-h-14 items-center justify-between rounded-[10px] border border-line bg-surface px-4 py-3 text-left font-medium hover:border-action focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action">
                {choice.label}<ArrowRight aria-hidden size={18} />
              </button>
            ))}
          </div>
        </>
      ) : null}

      {step === "target" ? (
        <>
          <div><p className="mb-2 text-sm text-action">Langkah 2 dari 3</p><h1 className="font-display text-3xl font-bold">Target harianmu?</h1><p className="mt-2 text-ink/70">Bisa diubah lagi dari tab Aku.</p></div>
          <div className="grid grid-cols-2 gap-3">
            {([5, 10, 15, 20] as DailyTarget[]).map((minutes) => (
              <button key={minutes} type="button" onClick={() => updateGuest((current) => ({ ...current, onboarding: { ...current.onboarding, targetMinutes: minutes, step: "start" } }))} className="min-h-20 rounded-[10px] border border-line bg-surface px-4 py-3 font-display text-xl font-bold hover:border-action focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action">
                {minutes} menit
              </button>
            ))}
          </div>
        </>
      ) : null}

      {step === "start" ? (
        <>
          <div><p className="mb-2 text-sm text-action">Langkah 3 dari 3</p><h1 className="font-display text-3xl font-bold">Mulai dari mana?</h1></div>
          <ExamContentNotice state={contentState} />
          <div className="flex flex-col gap-3">
            <button type="button" disabled={!contentState.content} onClick={() => {
              updateGuest((current) => ({ ...current, onboarding: { ...current.onboarding, startMode: "basic" } }));
              startFirstPractice(onboarding.exam);
            }} className="flex min-h-20 items-start gap-3 rounded-[10px] border border-line bg-surface p-4 text-left hover:border-action focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action">
              <Check aria-hidden className="mt-1 shrink-0 text-action" size={22} /><span><span className="block font-display text-lg font-bold">Mulai dari dasar</span><span className="mt-1 block text-sm text-ink/70">Langsung coba latihan pertama 5 soal.</span></span>
            </button>
            <button type="button" onClick={() => updateGuest((current) => ({ ...current, onboarding: { ...current.onboarding, startMode: "check", step: "level_check", levelCheckIndex: 0, levelCheckAnswers: [], suggestedExam: null } }))} className="flex min-h-20 items-start gap-3 rounded-[10px] border border-line bg-surface p-4 text-left hover:border-action focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action">
              <ArrowRight aria-hidden className="mt-1 shrink-0 text-action" size={22} /><span><span className="block font-display text-lg font-bold">Cek level</span><span className="mt-1 block text-sm text-ink/70">Jawab 12 soal tetap untuk mendapat saran level.</span></span>
            </button>
            <button type="button" onClick={leaveForDashboard} className="flex min-h-20 items-start gap-3 rounded-[10px] border border-line bg-surface p-4 text-left hover:border-action focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action">
              <ArrowRight aria-hidden className="mt-1 shrink-0 text-action" size={22} /><span><span className="block font-display text-lg font-bold">Lewati dulu, lihat isi app</span><span className="mt-1 block text-sm text-ink/70">Buka Belajar tanpa memulai latihan.</span></span>
            </button>
          </div>
          {notice ? <p role="alert" className="text-sm text-wrong">{notice}</p> : null}
        </>
      ) : null}
    </div>
  );
}
