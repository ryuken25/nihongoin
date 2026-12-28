"use client";

import { ArrowLeft, ArrowRight } from "lucide-react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";

import { AnswerChoice } from "@/components/AnswerChoice";
import { Button } from "@/components/Button";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { Furigana } from "@/components/Furigana";
import { Lulu } from "@/components/Lulu";
import { MockAudio } from "@/components/MockAudio";
import { MockResultView } from "@/components/MockResultView";
import { QuestionPrompt } from "@/components/QuestionPrompt";
import { useSessionKeys } from "@/components/SessionKeys";
import { StimulusText } from "@/components/StimulusText";
import { TrainLoading } from "@/components/TrainLoading";
import { useGuest } from "@/components/GuestProvider";
import { EXAM_INFO, QUESTION_TYPE_META, timedSections, type ExamId } from "@/config/exams";
import { getQuestionInstruction } from "@/config/question-instructions";
import { cn } from "@/lib/cn";
import { stripFurigana } from "@/lib/furigana";
import { setLeaveGuard } from "@/lib/leave-guard";
import { mockHistoryId, type MockAction, type PublicMockSession } from "@/lib/mock/types";

const textButton = "min-h-11 font-bold text-action underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action disabled:cursor-not-allowed disabled:opacity-50";

function formatClock(milliseconds: number): string {
  const seconds = Math.max(0, Math.ceil(milliseconds / 1000));
  return `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
}

/** Kertas penanda kecil yang ditempel di soal yang mau dilihat lagi. */
function MarkerTab({ filled, className }: { filled: boolean; className?: string }) {
  return <svg aria-hidden viewBox="0 0 12 18" className={className}><path d="M1.5 1.5h9v14L6 12l-4.5 3.5z" fill={filled ? "var(--c-accent)" : "none"} stroke="currentColor" strokeWidth="1.75" strokeLinejoin="round" /></svg>;
}

/** Bulatan lembar jawaban. Hitam kalau soalnya sudah dijawab. */
function SheetSummary({ total, empty }: { total: number; empty: number }) {
  return (
    <div aria-hidden className="mt-4 flex gap-1.5">
      {Array.from({ length: total }, (_, index) => <span key={index} className={cn("h-4 max-w-6 flex-1 rounded-full border-2 border-ink", index < total - empty && "bg-ink")} />)}
    </div>
  );
}

function UnavailableScreen({ title, children, onBack }: { title: string; children: ReactNode; onBack: () => void }) {
  return (
    <div className="flex max-w-2xl flex-col items-start gap-4">
      <Lulu scene="kosong" className="h-36 w-36" />
      <h1 className="font-display text-3xl font-extrabold">{title}</h1>
      <p className="text-ink/75">{children}</p>
      <Button size="lg" onClick={onBack}>Kembali ke Ujian</Button>
    </div>
  );
}

export function MockSession({ simulationAvailable, availableExams }: { simulationAvailable: boolean; availableExams: Record<ExamId, boolean> }) {
  const router = useRouter();
  const { state, loading: guestLoading, updateGuest } = useGuest();
  const [view, setView] = useState<PublicMockSession | null>(null);
  const [loading, setLoading] = useState(simulationAvailable);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Simulasi yang mungkin sedang berjalan belum bisa dipastikan, jadi jangan tawarkan mulai baru.
  const [loadFailed, setLoadFailed] = useState(false);
  const [confirmSubmit, setConfirmSubmit] = useState(false);
  const [confirmFinish, setConfirmFinish] = useState(false);
  const actionCount = useRef(0);
  const expiryDelay = useRef(1_000);
  const [clientNow, setClientNow] = useState(() => Date.now());
  const [clockOffset, setClockOffset] = useState(0);
  const expiryRequest = useRef<string | null>(null);
  const now = clientNow + clockOffset;
  const [leaveHref, setLeaveHref] = useState<string | null>(null);
  const running = view !== null && !view.result;
  useSessionKeys();

  useEffect(() => {
    if (!running) return;
    return setLeaveGuard(setLeaveHref);
  }, [running]);

  // Di HP, menu bawah diganti tombol pindah soal selama simulasi berjalan.
  useEffect(() => {
    if (!running) return;
    document.documentElement.dataset.simulasi = "berjalan";
    return () => { delete document.documentElement.dataset.simulasi; };
  }, [running]);

  const applyView = useCallback((next: PublicMockSession) => {
    setView(next);
    setClockOffset(next.serverNow - Date.now());
  }, []);

  const refresh = useCallback(async (quiet = false) => {
    const startedAfter = actionCount.current;
    try {
      const response = await fetch("/api/mock/session", { cache: "no-store", credentials: "same-origin" });
      // Jawaban yang baru dikirim lebih baru dari bacaan ini.
      if (startedAfter !== actionCount.current) return;
      if (response.status === 204 || response.status === 404) {
        setView(null);
        setError(null);
        setLoadFailed(false);
        return;
      }
      const body: unknown = await response.json();
      if (!response.ok) throw new Error("Simulasi belum bisa dibuka. Coba lagi.");
      if (startedAfter !== actionCount.current) return;
      const next = body as PublicMockSession;
      applyView(next);
      setError(null);
      setLoadFailed(false);
      expiryDelay.current = 1_000;
    } catch (cause) {
      setLoadFailed(true);
      if (cause instanceof TypeError) {
        setError(quiet ? "Koneksi putus. Jawaban yang sudah tersimpan tetap aman." : "Koneksi putus. Coba lagi.");
      } else {
        setError(cause instanceof SyntaxError ? "Simulasi belum bisa dibuka. Coba lagi." : cause instanceof Error ? cause.message : "Koneksi putus. Coba lagi.");
      }
    } finally {
      setLoading(false);
    }
  }, [applyView]);

  useEffect(() => {
    if (!simulationAvailable) return;
    const initialLoad = window.setTimeout(() => void refresh(true), 0);
    return () => window.clearTimeout(initialLoad);
  }, [refresh, simulationAvailable]);

  useEffect(() => {
    const timer = window.setInterval(() => setClientNow(Date.now()), 250);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!view || view.status !== "active") return;
    const poll = window.setInterval(() => void refresh(true), 15_000);
    const onVisible = () => {
      if (document.visibilityState === "visible") void refresh(true);
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearInterval(poll);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [refresh, view]);

  // Simulasi yang sedang berjalan menentukan ujian yang tampil di menu.
  const runningExam = running ? view.exam : null;
  useEffect(() => {
    if (guestLoading || !runningExam || runningExam === state.onboarding.exam) return;
    updateGuest((current) => ({ ...current, onboarding: { ...current.onboarding, exam: runningExam } }));
  }, [guestLoading, runningExam, state.onboarding.exam, updateGuest]);

  const deadline = view?.deadlineAt ?? null;
  const historyId = view ? mockHistoryId(view.exam, view.startedAt) : "";
  useEffect(() => {
    if (!view || view.status !== "active" || deadline === null || now < deadline) return;
    const key = `${historyId}:${deadline}`;
    if (expiryRequest.current === key) return;
    expiryRequest.current = key;
    void refresh(true).finally(() => {
      window.setTimeout(() => {
        if (expiryRequest.current === key) expiryRequest.current = null;
      }, expiryDelay.current);
      expiryDelay.current = Math.min(expiryDelay.current * 2, 30_000);
    });
  }, [deadline, historyId, now, refresh, view]);

  const result = view?.result;
  useEffect(() => {
    if (guestLoading || !view || !result || state.mockHistory.some((entry) => entry.id === historyId)) return;
    updateGuest((current) => current.mockHistory.some((entry) => entry.id === historyId) ? current : {
      ...current,
      mockHistory: [...current.mockHistory, {
        id: historyId,
        exam: view.exam,
        total: result.total,
        correct: result.correct,
        completedAt: new Date(result.submittedAt).toISOString(),
        percentage: result.percentage,
        focusAreas: result.focusAreas,
        sectionPercentages: result.scoringSections.map(({ id, label, percentage }) => ({ id, label, percentage })),
      }],
    });
  }, [guestLoading, historyId, result, state.mockHistory, updateGuest, view]);

  async function start() {
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/mock/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ exam: state.onboarding.exam }),
        cache: "no-store",
      });
      const body: unknown = await response.json();
      if (!response.ok) {
        const message = typeof body === "object" && body !== null && "message" in body && typeof body.message === "string" ? body.message : "Simulasi belum bisa dimulai.";
        throw new Error(message);
      }
      actionCount.current += 1;
      const next = body as PublicMockSession;
      applyView(next);
      window.scrollTo(0, 0);
    } catch (cause) {
      setError(cause instanceof TypeError ? "Simulasi belum bisa dimulai. Cek internetmu, lalu coba lagi." : cause instanceof SyntaxError ? "Simulasi belum bisa dimulai. Coba lagi." : cause instanceof Error ? cause.message : "Simulasi belum bisa dimulai.");
    } finally {
      setBusy(false);
    }
  }

  async function act(action: MockAction): Promise<boolean> {
    if (busy) return false;
    actionCount.current += 1;
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/mock/session", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(action),
        cache: "no-store",
      });
      const body: unknown = await response.json();
      if (!response.ok) {
        const message = typeof body === "object" && body !== null && "message" in body && typeof body.message === "string" ? body.message : "Belum berhasil. Coba lagi.";
        throw new Error(message);
      }
      const next = body as PublicMockSession;
      applyView(next);
      return true;
    } catch (cause) {
      setError(cause instanceof TypeError ? "Koneksi putus. Jawaban terakhir mungkin belum tersimpan. Coba lagi." : cause instanceof SyntaxError ? "Belum berhasil. Coba lagi." : cause instanceof Error ? cause.message : "Belum berhasil. Coba lagi.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  if (!simulationAvailable && !availableExams[state.onboarding.exam]) {
    return <UnavailableScreen title="Masih disiapkan" onBack={() => router.push("/ujian")}>Soal simulasi untuk ujian ini belum tersedia.</UnavailableScreen>;
  }
  if (!simulationAvailable) {
    return <UnavailableScreen title="Simulasi belum tersedia" onBack={() => router.push("/ujian")}>Kamu tetap bisa belajar lewat latihan lain.</UnavailableScreen>;
  }
  if (loading) return <TrainLoading label="Memuat simulasi" />;
  if (view?.result) return <MockResultView exam={view.exam} result={view.result} furigana={state.settings.furigana} onDone={() => router.push("/ujian")} />;

  if (!view && loadFailed) {
    return (
      <div className="flex max-w-2xl flex-col items-start gap-4">
        <Lulu scene="offline" className="h-36 w-36" />
        <h1 className="font-display text-3xl font-extrabold">Simulasi belum bisa dibuka</h1>
        <p role="alert" className="text-ink/75">Cek internetmu, lalu coba lagi. Kalau simulasimu sedang berjalan, jawabannya aman tapi waktunya tetap jalan.</p>
        <div className="flex flex-wrap gap-3">
          <Button size="lg" onClick={() => { setLoading(true); void refresh(true); }}>Coba lagi</Button>
          <Button size="lg" variant="secondary" onClick={() => router.push("/ujian")}>Kembali ke Ujian</Button>
        </div>
      </div>
    );
  }

  if (!view) {
    const exam = state.onboarding.exam;
    const contentAvailable = availableExams[exam];
    return (
      <div className="flex max-w-3xl flex-col gap-7">
        <header>
          <h1 className="font-display text-3xl font-extrabold sm:text-4xl">Simulasi mini 12 soal</h1>
          <p className="mt-2 text-ink/75">Soal contoh untuk latihan, bukan soal resmi.</p>
        </header>
        <div className="grid gap-7 sm:grid-cols-2 sm:gap-10">
          <section aria-labelledby="urutan-simulasi">
            <h2 id="urutan-simulasi" className="font-display text-xl font-extrabold">Urutan {EXAM_INFO[exam].name}</h2>
            <ol className="relative mt-3">
              <span aria-hidden className="absolute bottom-7 left-[1.0625rem] top-7 w-2.5 bg-action" />
              {timedSections[exam].map((item, index) => (
                <li key={item.id} className="relative flex min-h-14 items-center gap-4">
                  <span aria-hidden className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-[5px] border-action bg-surface font-display font-extrabold leading-none">{index + 1}</span>
                  <span className="min-w-0 break-words font-medium">{item.label}</span>
                </li>
              ))}
            </ol>
          </section>
          <section aria-labelledby="aturan-simulasi">
            <h2 id="aturan-simulasi" className="font-display text-xl font-extrabold">Aturan mainnya</h2>
            <ul className="mt-3 flex flex-col gap-3 text-ink/85">
              <li className="font-bold text-ink">Waktu tetap berjalan walaupun halaman ini ditutup atau dimuat ulang.</li>
              <li>Jawaban tersimpan setiap kali kamu memilih.</li>
              {exam === "jft" ? <>
                <li>Satu sisa waktu total dipakai untuk semua bagian. Waktu habis langsung mengumpulkan simulasi.</li>
                <li>Di dalam bagian kamu boleh kembali dan mengubah jawaban, kecuali bagian mendengar. Audio maksimal 2 kali.</li>
                <li>Bagian yang sudah selesai tidak bisa dibuka lagi.</li>
              </> : <>
                <li>Tiap blok punya waktu sendiri. Waktu habis langsung pindah blok, dan di blok terakhir simulasi dikumpulkan.</li>
                <li>Kamu bebas berpindah soal di dalam blok aktif.</li>
              </>}
            </ul>
          </section>
        </div>
        {error ? <p role="alert" className="font-medium text-wrong">{error}</p> : null}
        <div className="flex flex-col items-stretch gap-3 sm:flex-row sm:items-center sm:gap-6">
          {!contentAvailable ? <p role="status" className="font-bold">Masih disiapkan</p> : <Button size="lg" className="sm:min-w-56" disabled={busy} onClick={() => void start()}>{busy ? "Menyiapkan simulasi…" : "Mulai simulasi"}</Button>}
          <button type="button" className={textButton} onClick={() => router.push("/ujian")}>Kembali ke Ujian</button>
        </div>
      </div>
    );
  }

  const question = view.questions.find(
    (item) => item.questionIndex === view.currentQuestionIndex,
  );
  const section = view.sections[view.activeSectionIndex];
  if (!question || !section) return <p role="alert">Data simulasi tidak lengkap. Muat ulang halaman.</p>;
  const sectionIndexes = Array.from(
    { length: section.questionCount },
    (_, offset) => section.firstQuestionIndex + offset,
  );
  const position = view.currentQuestionIndex - section.firstQuestionIndex;
  const selected = view.answers[question.id] ?? null;
  const marked = view.markedQuestionIds.includes(question.id);
  const stimulus = question.stimulusId ? view.stimuli.find((item) => item.id === question.stimulusId) : undefined;
  const emptyCount = view.unansweredCount;
  const sectionEmptyCount = sectionIndexes.filter((index) => {
    const item = view.questions.find((entry) => entry.questionIndex === index);
    return !item || view.answers[item.id] === undefined;
  }).length;
  const sectionWord = view.exam === "jft" ? "bagian" : "blok";
  const finishSection = () => act({ type: "finishSection", sectionId: section.id }).then((success) => {
    setConfirmFinish(false);
    if (success) window.scrollTo(0, 0);
    else void refresh(true);
  });
  const goTo = (questionIndex: number) => act({ type: "navigate", questionIndex }).then((success) => { if (success) window.scrollTo(0, 0); });
  const lastSection = view.activeSectionIndex === view.sections.length - 1;
  const isLinearListening = !section.canGoBackward && !section.canSkip;

  return (
    <div className="flex min-w-0 flex-col gap-5 pb-5">
      <div className="sticky top-0 z-10 -mx-4 -mt-6 flex items-center justify-between gap-3 border-b-2 border-line bg-paper px-4 py-2 pt-[calc(0.5rem+env(safe-area-inset-top))] sm:mx-0 sm:px-0 lg:mt-0">
        <div className="min-w-0">
          <h1 className="font-display text-xl font-extrabold leading-tight sm:text-2xl">{section.label}</h1>
          <p className="text-sm text-ink/75">Soal {position + 1} dari {section.questionCount}, {sectionWord} {view.activeSectionIndex + 1} dari {view.sections.length}</p>
        </div>
        <div className="shrink-0 text-right"><p aria-hidden className="text-xs text-ink/75">{view.exam === "jft" ? "Sisa waktu total" : "Sisa waktu blok"}</p><p aria-label={view.exam === "jft" ? "Sisa waktu total" : "Sisa waktu blok"} role="timer" className={`font-display text-2xl font-extrabold leading-tight tabular-nums sm:text-3xl ${(deadline ?? now) - now < 60_000 ? "text-wrong" : ""}`}>{formatClock((deadline ?? now) - now)}</p></div>
      </div>
      {error ? <p role="alert" className="border-y-2 border-wrong py-2 font-medium text-wrong">{error}</p> : null}
      <nav aria-label={view.exam === "jft" ? "Soal dalam bagian" : "Soal dalam blok"} className="flex flex-wrap gap-y-2 pl-0.5 pt-1.5">{sectionIndexes.map((index) => {
        const item = view.questions.find((entry) => entry.questionIndex === index);
        const nextLinear = isLinearListening && index === view.currentQuestionIndex + 1;
        const forbidden = isLinearListening
          ? index !== view.currentQuestionIndex && !nextLinear
          : !item;
        const markedItem = item ? view.markedQuestionIds.includes(item.id) : false;
        const answeredItem = item ? view.answers[item.id] !== undefined : false;
        return <button key={item?.id ?? `belum-dibuka-${index}`} type="button" aria-label={`Soal ${sectionIndexes.indexOf(index) + 1}${markedItem ? ", ditandai" : ""}`} aria-current={index === view.currentQuestionIndex ? "true" : undefined} disabled={busy || forbidden || (!item && !nextLinear)} onClick={() => void act({ type: "navigate", questionIndex: index })} className={cn("relative -ml-0.5 flex min-h-14 min-w-13 flex-col items-center justify-center gap-1 border-2 border-line bg-surface font-display font-extrabold leading-none focus-visible:z-20 disabled:cursor-not-allowed enabled:hover:bg-soft aria-current:z-10 aria-current:border-action aria-current:bg-action aria-current:text-action-contrast", forbidden && "text-ink/45")}>{sectionIndexes.indexOf(index) + 1}<span aria-hidden className={cn("h-3 w-5 rounded-full border-2 border-current", answeredItem && "bg-current")} />{markedItem ? <MarkerTab filled className="absolute -top-1.5 right-0.5 h-4 text-ink" /> : null}</button>;
      })}</nav>
      <div className={stimulus ? "grid min-w-0 gap-5 xl:grid-cols-2 xl:items-start xl:gap-8" : "flex min-w-0 flex-col gap-5 lg:max-w-3xl"}>
      {stimulus ? <section className="min-w-0 xl:sticky xl:top-6 xl:max-h-[calc(100dvh-3rem)] xl:overflow-y-auto border-2 border-ink/70 bg-surface p-4 sm:p-5"><h2 className="font-display text-lg font-bold" lang="ja"><Furigana text={stimulus.title ?? ""} enabled={state.settings.furigana} /></h2><div className="mt-3"><StimulusText text={stimulus.text} enabled={state.settings.furigana} /></div></section> : null}
      <div className="flex min-w-0 flex-col gap-5">
      <MockAudio question={question} plays={view.audioPlays[question.id] ?? 0} maxPlays={section.maxAudioPlays} disabled={busy} onPlay={() => act({ type: "playAudio", questionId: question.id })} />
      <section aria-labelledby="pertanyaan-simulasi">
        <p className="text-sm font-bold">{QUESTION_TYPE_META[question.type].label}</p>
        <QuestionPrompt as="h2" headingId="pertanyaan-simulasi" headingClassName="mt-2" prompt={question.prompt} instruction={getQuestionInstruction(question.type, view.exam === "jft" ? "id" : "ja")} instructionLanguage={view.exam === "jft" ? "id" : "ja"} furigana={state.settings.furigana} />
        {question.starPosition ? <p className="mt-2 text-sm text-ink/75">Bintang ★ ada di posisi {question.starPosition}.</p> : null}
      </section>
      <div data-answer-choices className="flex flex-col gap-3" role="group" aria-label="Pilihan jawaban simulasi">{question.choices.map((choice, index) => <AnswerChoice key={index} marker={String(index + 1)} selected={selected === index} disabled={busy} onSelect={() => void act({ type: "answer", questionId: question.id, choiceIndex: index })}>{choice.imageSrc ? <Image src={choice.imageSrc} alt={stripFurigana(choice.imageAlt ?? "")} width={140} height={105} unoptimized /> : <Furigana text={choice.text ?? ""} enabled={state.settings.furigana} />}</AnswerChoice>)}</div>
      {section.canMark ? <button type="button" className={cn(textButton, "inline-flex items-center gap-2.5 self-start disabled:opacity-100")} disabled={busy} aria-pressed={marked} onClick={() => void act({ type: "mark", questionId: question.id, marked: !marked })}><MarkerTab filled={marked} className="h-5 shrink-0" />{marked ? "Ditandai untuk dilihat lagi" : "Tandai untuk dilihat lagi"}</button> : null}
      </div>
      </div>
      <div className={`sticky bottom-0 z-10 -mx-4 border-t-2 border-line bg-paper px-4 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-3 sm:mx-0 sm:px-0 lg:static ${stimulus ? "xl:ml-[calc(50%+1rem)]" : "lg:max-w-3xl"}`}>
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
          <p aria-live="polite" className="min-h-5 w-full text-sm text-ink/75 sm:order-1 sm:w-auto sm:flex-1 sm:text-center">{busy ? "Menyimpan jawaban…" : selected !== null ? "Jawaban tersimpan" : ""}</p>
          {section.canGoBackward ? <Button variant="secondary" className="shrink-0" disabled={busy || position <= 0} onClick={() => void goTo(sectionIndexes[position - 1] ?? view.currentQuestionIndex)}><ArrowLeft aria-hidden size={18} /><span className="max-[22rem]:sr-only">Sebelumnya</span></Button> : <span />}
          {position < sectionIndexes.length - 1 ? <Button data-enter-action className="sm:order-2" disabled={busy} onClick={() => void goTo(sectionIndexes[position + 1] ?? view.currentQuestionIndex)}>Berikutnya <ArrowRight aria-hidden size={18} /></Button> : <Button className="sm:order-2" disabled={busy} onClick={() => lastSection ? setConfirmSubmit(true) : sectionEmptyCount > 0 ? setConfirmFinish(true) : void finishSection()}>{lastSection ? "Kumpulkan simulasi" : `Selesaikan ${sectionWord}`}</Button>}
        </div>
        {lastSection && position < sectionIndexes.length - 1 ? <button type="button" className={cn(textButton, "mt-1 w-full sm:w-auto")} disabled={busy} onClick={() => setConfirmSubmit(true)}>Kumpulkan sekarang</button> : null}
      </div>
      {leaveHref ? <ConfirmDialog id="konfirmasi-keluar" title="Keluar dari simulasi?" onCancel={() => setLeaveHref(null)} actions={<><Button variant="secondary" onClick={() => router.push(leaveHref)}>Ya, keluar</Button><Button autoFocus onClick={() => setLeaveHref(null)}>Lanjut mengerjakan</Button></>}>
        <p className="mt-3 text-ink/75">Jawabanmu sudah tersimpan, tapi waktu tetap berjalan. Untuk lanjut lagi, buka tab Ujian lalu pilih Mulai simulasi mini.</p>
      </ConfirmDialog> : null}
      {confirmFinish ? <ConfirmDialog id="konfirmasi-selesai" title={`Selesaikan ${sectionWord} ini?`} onCancel={() => setConfirmFinish(false)} actions={<><Button variant="secondary" disabled={busy} onClick={() => void finishSection()}>Ya, lanjut</Button><Button autoFocus onClick={() => setConfirmFinish(false)}>Cek lagi</Button></>}>
        <SheetSummary total={section.questionCount} empty={sectionEmptyCount} />
        <p className="mt-3 text-ink/75">Masih ada <strong>{sectionEmptyCount} soal kosong</strong>. Setelah lanjut, kamu tidak bisa kembali ke {sectionWord} ini.</p>
      </ConfirmDialog> : null}
      {confirmSubmit ? <ConfirmDialog id="konfirmasi-kumpul" title="Kumpulkan simulasi?" onCancel={() => setConfirmSubmit(false)} actions={<><Button autoFocus variant="secondary" disabled={busy} onClick={() => setConfirmSubmit(false)}>Batal</Button><Button disabled={busy} onClick={() => void act({ type: "submit", confirm: true }).then((success) => { if (success) { setConfirmSubmit(false); window.scrollTo(0, 0); } })}>Ya, kumpulkan</Button></>}>
        <SheetSummary total={view.totalQuestionCount} empty={emptyCount} />
        <p className="mt-3 text-ink/75">{emptyCount > 0 ? <>Masih ada <strong>{emptyCount} soal kosong</strong>. </> : "Semua soal sudah dijawab. "}Jawaban tidak bisa diubah setelah dikumpulkan.</p>
        {error ? <p role="alert" className="mt-3 text-sm text-wrong">{error}</p> : null}
      </ConfirmDialog> : null}
    </div>
  );
}
