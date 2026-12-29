"use client";

import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";

import { useAccount } from "@/components/AccountProvider";
import { AnswerChoice } from "@/components/AnswerChoice";
import { BackSign } from "@/components/BackSign";
import { Button } from "@/components/Button";
import { examContentLoadingLabel, useExamContent, type ExamContentValue } from "@/components/ExamContentProvider";
import { Furigana } from "@/components/Furigana";
import { useSessionKeys } from "@/components/SessionKeys";
import { SessionProgressTrack } from "@/components/SessionProgressTrack";
import { StationNumber, StationSign } from "@/components/StationSign";
import { useGuest } from "@/components/GuestProvider";
import { EXAM_HINTS } from "@/config/exam-hints";
import { EXAM_IDS, EXAM_INFO, type ExamId } from "@/config/exams";
import {
  LEVEL_CHECK_QUESTIONS,
  suggestExam,
} from "@/config/level-check";
import { cn } from "@/lib/cn";
import type { DailyTarget } from "@/lib/guest";
import { makeActiveSession, selectFirstPracticeQuestions } from "@/lib/practice";

/** Jalur JLPT dari yang termudah, supaya petanya berurutan. JFT-Basic punya jalur sendiri. */
const jlptStops = EXAM_IDS.filter((id) => EXAM_INFO[id].family === "jlpt");
const targets: DailyTarget[] = [5, 10, 15, 20];

export function Onboarding() {
  const router = useRouter();
  const { state, updateGuest } = useGuest();
  const { user } = useAccount();
  const [notice, setNotice] = useState<string | null>(null);
  useSessionKeys();
  const { onboarding } = state;
  const step = onboarding.step;
  const practiceExam = onboarding.suggestedExam ?? onboarding.exam;
  const contentState = useExamContent(
    practiceExam,
    (step === "start" && !onboarding.kanaFirst) || (step === "level_check" && Boolean(onboarding.suggestedExam)),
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

  /** Langkah awal ditandai selesai oleh AppShell setelah halaman menulis terbuka. Kalau ditandai di sini, halaman awal keburu pindah ke Belajar. */
  function startWriting(path: string) {
    updateGuest((current) => ({ ...current, onboarding: { ...current.onboarding, startMode: "basic" } }));
    router.push(path);
  }

  function chooseExam(choice: ExamId | "unknown" | "kana") {
    updateGuest((current) => ({
      ...current,
      onboarding: { ...current.onboarding, exam: choice === "unknown" || choice === "kana" ? "n5" : choice, unknownLevel: choice === "unknown", kanaFirst: choice === "kana", step: "target" },
    }));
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
      const place = jlptStops.indexOf(suggested);
      const before = jlptStops[place - 1];
      const after = jlptStops[place + 1];
      return (
        <div data-line={suggested} className="mx-auto flex w-full max-w-md flex-col gap-6 px-4 py-10 lg:min-h-dvh lg:justify-center pendek:py-5">
          <StationSign previous={before ? EXAM_INFO[before].name : undefined} next={after ? EXAM_INFO[after].name : undefined}>
            <StationNumber line={EXAM_INFO[suggested].shortName} size="lg" />
            <h1 className="mt-2 font-display text-3xl font-extrabold leading-tight">Saran mulai dari {EXAM_INFO[suggested].name}</h1>
          </StationSign>
          <p className="text-ink/80">Ini saran belajar dari 12 soal, bukan penilaian resmi atau prediksi kelulusan.</p>
          <div className="flex flex-col gap-3">
            <Button size="lg" className="min-h-16 text-lg" disabled={!contentState.content} onClick={() => startFirstPractice(suggested)}>{contentState.loading ? "Memuat soal" : "Mulai latihan pertama"}</Button>
            <ContentTrouble state={contentState} />
            {notice ? <p role="alert" className="font-medium text-wrong">{notice}</p> : null}
            <Button variant="secondary" size="lg" onClick={leaveForDashboard}>Simpan dan keluar</Button>
          </div>
          <BackSign onClick={() => updateGuest((current) => ({
            ...current,
            onboarding: { ...current.onboarding, suggestedExam: null, levelCheckIndex: LEVEL_CHECK_QUESTIONS.length - 1 },
          }))}>Kembali ke soal terakhir</BackSign>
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
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-5 px-4 py-5 lg:py-10 pendek:gap-3 pendek:py-2">
        <div className="flex items-center justify-between gap-2">
          <BackSign onClick={() => {
            if (index === 0) {
              goBack("start");
            } else {
              updateGuest((current) => ({ ...current, onboarding: { ...current.onboarding, levelCheckIndex: index - 1 } }));
            }
          }}>Kembali</BackSign>
          <button type="button" onClick={leaveForDashboard} className="group inline-flex min-h-11 min-w-0 items-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action">
            <span className="flex h-10 items-center border-2 border-action whitespace-nowrap bg-surface px-2 font-display text-sm font-extrabold text-action group-hover:bg-soft sm:px-4 sm:text-base">Simpan dan keluar</span>
          </button>
        </div>
        <SessionProgressTrack value={index} max={LEVEL_CHECK_QUESTIONS.length} currentIndex={index} label={`Cek level, soal ${index + 1} dari ${LEVEL_CHECK_QUESTIONS.length}`} ariaLabel="Progres cek level" />
        <h1 lang="ja" className="mt-2 font-display text-2xl font-bold leading-relaxed pendek:mt-0 pendek:text-xl"><Furigana text={question.prompt} enabled={false} /></h1>
        <div data-answer-choices className="flex flex-col gap-3 pendek:grid pendek:grid-cols-2" role="group" aria-label="Pilihan cek level">
          {question.choices.map((choice, choiceIndex) => (
            <AnswerChoice key={choice} marker={String(choiceIndex + 1)} selected={selected === choiceIndex} onSelect={() => updateGuest((current) => {
              const answers = [...current.onboarding.levelCheckAnswers];
              answers[index] = choiceIndex;
              return { ...current, onboarding: { ...current.onboarding, levelCheckAnswers: answers } };
            })}>
              <span lang="ja" className="text-lg"><Furigana text={choice} enabled={false} /></span>
            </AnswerChoice>
          ))}
        </div>
        <Button data-enter-action size="lg" className="mt-1 lg:min-w-64 lg:self-end" disabled={selected === undefined} onClick={() => updateGuest((current) => {
          if (index === LEVEL_CHECK_QUESTIONS.length - 1) {
            return { ...current, onboarding: { ...current.onboarding, suggestedExam: suggestExam(current.onboarding.levelCheckAnswers) } };
          }
          return { ...current, onboarding: { ...current.onboarding, levelCheckIndex: index + 1 } };
        })}>{index === LEVEL_CHECK_QUESTIONS.length - 1 ? "Lihat saran" : "Soal berikutnya"}</Button>
      </div>
    );
  }

  const stepNumber = step === "exam" ? 1 : step === "target" ? 2 : 3;
  const checkRow = (
    <BoardRow key="cek" title="Cek level" note="Nanti dapat saran level" side="12 soal" onClick={() => updateGuest((current) => ({ ...current, onboarding: { ...current.onboarding, startMode: "check", step: "level_check", levelCheckIndex: 0, levelCheckAnswers: [], suggestedExam: null } }))} />
  );
  const basicRow = (
    <BoardRow
      key="dasar"
      title="Mulai dari dasar"
      note="Langsung ke latihan pertama"
      side={contentState.content ? "5 soal" : contentState.loading ? "Memuat" : "Tertunda"}
      disabled={!contentState.content}
      onClick={() => {
        updateGuest((current) => ({ ...current, onboarding: { ...current.onboarding, startMode: "basic" } }));
        startFirstPractice(onboarding.exam);
      }}
    />
  );

  return (
    <div data-line={onboarding.kanaFirst && step !== "exam" ? "kana" : undefined} className="mx-auto flex w-full max-w-3xl flex-col px-4 pb-10 pt-5 lg:min-h-dvh lg:max-w-5xl lg:justify-center lg:px-10 lg:py-10 pendek:pt-2">
      {step === "exam" && user ? null : <BackSign onClick={() => goBack(step === "exam" ? "welcome" : step === "target" ? "exam" : "target")}>Kembali</BackSign>}
      <div className="mb-6 mt-3 flex flex-col gap-6 md:mb-8 md:flex-row-reverse md:items-end md:justify-between pendek:mb-4 pendek:mt-1">
        <OnboardingTicket step={stepNumber} line={onboarding.unknownLevel ? "?" : onboarding.kanaFirst ? "あ" : EXAM_INFO[onboarding.exam].shortName} minutes={onboarding.targetMinutes} />
        <div className="min-w-0">
          <p className="sr-only">Langkah {stepNumber} dari 3</p>
          <h1 className="font-display text-3xl font-extrabold leading-tight lg:text-4xl">{step === "exam" ? "Mau belajar apa?" : step === "target" ? "Target harianmu?" : "Mulai dari mana?"}</h1>
          {step === "target" ? <p className="mt-2 text-ink/80">Bisa diubah lagi dari tab Aku.</p> : null}
        </div>
      </div>

      {step === "exam" ? (
        <>
          <ol className="-mx-2 md:mx-0 md:grid md:grid-cols-5">
            {jlptStops.map((id, index) => (
              <li key={id} data-line={id} className="relative">
                {index < jlptStops.length - 1 ? <span aria-hidden className="pointer-events-none absolute -bottom-8 left-[1.6875rem] top-8 z-10 w-2.5 bg-action md:bottom-auto md:left-1/2 md:top-[2.0625rem] md:h-2.5 md:w-full" /> : null}
                <StopButton onClick={() => chooseExam(id)} name={EXAM_INFO[id].name} hint={EXAM_HINTS[id]} upright><StationNumber line={EXAM_INFO[id].shortName} className="relative z-20 md:h-14 md:w-14 md:text-base" /></StopButton>
              </li>
            ))}
          </ol>
          <div className="mt-3 border-t-2 border-dashed border-line pt-3 md:mt-6 md:grid md:grid-cols-3 md:gap-4 md:pt-6">
            <div data-line="jft" className="-mx-2 md:mx-0"><StopButton onClick={() => chooseExam("jft")} name={EXAM_INFO.jft.name} hint={EXAM_HINTS.jft}><StationNumber line={EXAM_INFO.jft.shortName} /></StopButton></div>
            {/* Belum punya jalur, jadi lambangnya masih kosong. */}
            <div className="-mx-2 md:mx-0"><StopButton onClick={() => chooseExam("unknown")} name="Belum tahu levelku" hint="Jawab 12 soal, nanti dapat saran"><span aria-hidden className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border-4 border-dashed border-ink/55 font-display text-xl font-extrabold">?</span></StopButton></div>
            {/* Tingkat paling awal, di bawah semua ujian. */}
            <div data-line="kana" className="-mx-2 mt-3 border-t-2 border-dashed border-line pt-3 md:mx-0 md:mt-0 md:border-t-0 md:pt-0"><StopButton onClick={() => chooseExam("kana")} name="Hiragana dan katakana" hint="Belum bisa baca huruf Jepang? Mulai dari sini"><StationNumber line="あ" /></StopButton></div>
          </div>
        </>
      ) : null}

      {step === "target" ? (
        <div className="grid grid-cols-2 gap-x-3 gap-y-4 md:grid-cols-4">
          {targets.map((minutes) => (
            <button key={minutes} type="button" onClick={() => updateGuest((current) => ({ ...current, onboarding: { ...current.onboarding, targetMinutes: minutes, step: "start" } }))} className="flex min-w-0 flex-col items-center gap-3 rounded-lg py-3 hover:bg-soft active:bg-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action">
              <MinuteClock minutes={minutes} />
              <span className="font-display text-xl font-extrabold lg:text-2xl">{minutes} menit</span>
            </button>
          ))}
        </div>
      ) : null}

      {step === "start" ? (
        <div className="flex flex-col gap-4">
          {contentState.loading ? <p role="status" className="sr-only">{examContentLoadingLabel(practiceExam)}</p> : null}
          <ul className="overflow-hidden rounded-md bg-[#16202c] text-white dark:border-2 dark:border-line">
            {/* Yang belum tahu levelnya ditawari cek level lebih dulu. */}
            {onboarding.kanaFirst ? <>
              <BoardRow title="Mulai dari hiragana" note="Baca dan tulis あいうえお" side="5 huruf" onClick={() => startWriting("/menulis/hiragana-01")} />
              <BoardRow title="Pilih huruf sendiri" note="Buka peta hiragana dan katakana" onClick={() => startWriting("/menulis/kana")} />
            </> : onboarding.unknownLevel ? [checkRow, basicRow] : [basicRow, checkRow]}
            <BoardRow title="Lewati dulu, lihat isi app" note="Latihannya bisa kapan saja" onClick={leaveForDashboard} />
          </ul>
          <ContentTrouble state={contentState} />
          {notice ? <p role="alert" className="font-medium text-wrong">{notice}</p> : null}
        </div>
      ) : null}
    </div>
  );
}

/** Pemberhentian di peta jalur. Yang `upright` berdiri tegak di rel mendatar saat layarnya cukup lebar. */
function StopButton({ name, hint, upright = false, onClick, children }: { name: string; hint: string; upright?: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" onClick={onClick} className={cn("flex min-h-16 w-full items-center gap-4 rounded-md px-2 py-1.5 text-left hover:bg-soft active:bg-soft focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-action", upright && "md:h-full md:flex-col md:gap-3 md:py-2.5 md:text-center")}>
      {children}
      <span className="min-w-0">
        <span className="block font-display text-lg font-extrabold leading-snug">{name}</span>
        <span aria-hidden className="block text-sm text-ink/75">{hint}</span>
      </span>
    </button>
  );
}

/** Tiket yang terisi sedikit demi sedikit. Kolom yang sedang dipilih berwarna jalur. */
function OnboardingTicket({ step, line, minutes }: { step: 1 | 2 | 3; line: string; minutes: number | null }) {
  const cells = [
    { label: "Jalur", value: line },
    { label: "Per hari", value: minutes ? `${minutes} menit` : "" },
    { label: "Mulai", value: "" },
  ];
  return (
    <div aria-hidden className="ticket grid w-full shrink-0 grid-cols-3 bg-soft md:w-88">
      {cells.map((cell, index) => (
        <div key={cell.label} className={cn("min-h-16 px-1.5 py-2 text-center pendek:min-h-14 pendek:py-1.5", index > 0 && "border-l-2 border-dashed border-paper", index + 1 === step && "bg-action text-action-contrast")}>
          <p className="text-xs font-medium">{cell.label}</p>
          <p className="mt-0.5 font-display text-lg font-extrabold leading-tight">{index + 1 < step ? cell.value : index + 1 === step ? "Pilih" : ""}</p>
        </div>
      ))}
    </div>
  );
}

/** Jam peron. Bagian yang berwarna adalah menit belajar tiap hari. */
function MinuteClock({ minutes }: { minutes: number }) {
  const angle = (minutes / 60) * Math.PI * 2;
  const x = (50 + 36 * Math.sin(angle)).toFixed(2);
  const y = (50 - 36 * Math.cos(angle)).toFixed(2);
  return (
    <svg aria-hidden viewBox="0 0 100 100" className="h-28 w-28 lg:h-36 lg:w-36 pendek:h-24 pendek:w-24">
      <circle cx="50" cy="50" r="46" fill="var(--c-surface)" stroke="var(--c-ink)" strokeWidth="6" />
      {Array.from({ length: 12 }, (_, tick) => <path key={tick} d="M50 10v5" stroke="var(--c-ink)" strokeWidth={tick % 3 === 0 ? 4 : 2} transform={`rotate(${tick * 30} 50 50)`} />)}
      <path d={`M50 50V14A36 36 0 0 1 ${x} ${y}Z`} fill="var(--c-action)" />
      <path d={`M50 14V50L${x} ${y}`} fill="none" stroke="var(--c-ink)" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="50" cy="50" r="5" fill="var(--c-ink)" />
    </svg>
  );
}

/** Satu baris papan keberangkatan. Kolom kanan berisi jumlah soalnya. */
function BoardRow({ title, note, side, disabled = false, onClick }: { title: string; note: string; side?: string; disabled?: boolean; onClick: () => void }) {
  return (
    <li className="border-t-2 border-[#3a4a59] first:border-t-0">
      <button type="button" disabled={disabled} onClick={onClick} className="flex min-h-20 w-full items-center gap-4 px-4 py-3 text-left enabled:hover:bg-[#22303d] enabled:active:bg-[#22303d] disabled:cursor-not-allowed focus-visible:outline-3 focus-visible:outline-offset-[-5px] focus-visible:outline-[#f0b400] lg:min-h-24 lg:px-6">
        <span className={cn("min-w-0 flex-1", disabled && "opacity-65")}>
          <span className="block font-display text-xl font-extrabold leading-snug lg:text-2xl">{title}</span>
          <span className="mt-0.5 block text-sm text-white/80 lg:text-base">{note}</span>
        </span>
        {side ? <span className="shrink-0 font-display text-lg font-extrabold text-[#f0b400] lg:text-2xl">{side}</span> : null}
      </button>
    </li>
  );
}

function ContentTrouble({ state }: { state: ExamContentValue }) {
  if (!state.error) return null;
  return (
    <div role="alert" className="flex flex-wrap items-center justify-between gap-3">
      <p className="min-w-0 font-medium text-wrong">{state.error}</p>
      <Button variant="secondary" onClick={state.retry}>Coba lagi</Button>
    </div>
  );
}
