"use client";

import { ArrowLeft, ArrowRight, Bookmark, BookmarkCheck, Clock3, Flag } from "lucide-react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

import { AnswerChoice } from "@/components/AnswerChoice";
import { Button } from "@/components/Button";
import { Furigana } from "@/components/Furigana";
import { MockAudio } from "@/components/MockAudio";
import { MockResultView } from "@/components/MockResultView";
import { QuestionPrompt } from "@/components/QuestionPrompt";
import { useSessionKeys } from "@/components/SessionKeys";
import { StimulusText } from "@/components/StimulusText";
import { useGuest } from "@/components/GuestProvider";
import { QUESTION_TYPE_META, type ExamId } from "@/config/exams";
import { getQuestionInstruction } from "@/config/question-instructions";
import { stripFurigana } from "@/lib/furigana";
import { setLeaveGuard } from "@/lib/leave-guard";
import { mockHistoryId, type MockAction, type PublicMockSession } from "@/lib/mock/types";

function formatClock(milliseconds: number): string {
  const seconds = Math.max(0, Math.ceil(milliseconds / 1000));
  return `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
}

export function MockSession({ simulationAvailable, availableExams }: { simulationAvailable: boolean; availableExams: Record<ExamId, boolean> }) {
  const router = useRouter();
  const { state, updateGuest } = useGuest();
  const [view, setView] = useState<PublicMockSession | null>(null);
  const [loading, setLoading] = useState(simulationAvailable);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmSubmit, setConfirmSubmit] = useState(false);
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

  const applyView = useCallback((next: PublicMockSession) => {
    setView(next);
    setClockOffset(next.serverNow - Date.now());
  }, []);

  const refresh = useCallback(async (quiet = false) => {
    try {
      const response = await fetch("/api/mock/session", { cache: "no-store", credentials: "same-origin" });
      if (response.status === 204 || response.status === 404) {
        setView(null);
        setError(null);
        return;
      }
      const body: unknown = await response.json();
      if (!response.ok) throw new Error("Simulasi belum bisa dibuka. Coba lagi.");
      const next = body as PublicMockSession;
      applyView(next);
      setError(null);
    } catch (cause) {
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
    if (!runningExam || runningExam === state.onboarding.exam) return;
    updateGuest((current) => ({ ...current, onboarding: { ...current.onboarding, exam: runningExam } }));
  }, [runningExam, state.onboarding.exam, updateGuest]);

  const deadline = view?.deadlineAt ?? null;
  const historyId = view ? mockHistoryId(view.exam, view.startedAt) : "";
  useEffect(() => {
    if (!view || view.status !== "active" || deadline === null || now < deadline) return;
    const key = `${historyId}:${deadline}`;
    if (expiryRequest.current === key) return;
    expiryRequest.current = key;
    void refresh(true).finally(() => {
      if (expiryRequest.current === key) expiryRequest.current = null;
    });
  }, [deadline, historyId, now, refresh, view]);

  const result = view?.result;
  useEffect(() => {
    if (!view || !result || state.mockHistory.some((entry) => entry.id === historyId)) return;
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
  }, [historyId, result, state.mockHistory, updateGuest, view]);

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
      const next = body as PublicMockSession;
      applyView(next);
    } catch (cause) {
      setError(cause instanceof TypeError ? "Simulasi belum bisa dimulai. Cek internetmu, lalu coba lagi." : cause instanceof SyntaxError ? "Simulasi belum bisa dimulai. Coba lagi." : cause instanceof Error ? cause.message : "Simulasi belum bisa dimulai.");
    } finally {
      setBusy(false);
    }
  }

  async function act(action: MockAction): Promise<boolean> {
    if (busy) return false;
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
    return <div className="rounded-lg border-2 border-line bg-surface p-4"><h1 className="font-display text-2xl font-bold">Masih disiapkan</h1><p className="mt-2 text-sm text-ink/70">Soal simulasi untuk ujian ini belum tersedia.</p><Button className="mt-4" onClick={() => router.push("/ujian")}>Kembali ke Ujian</Button></div>;
  }
  if (!simulationAvailable) {
    return <div className="rounded-lg border-2 border-line bg-surface p-4"><h1 className="font-display text-2xl font-bold">Simulasi belum tersedia</h1><p className="mt-2 text-sm text-ink/70">Simulasi belum bisa dipakai saat ini. Kamu tetap bisa belajar lewat latihan lain.</p><Button className="mt-4" onClick={() => router.push("/ujian")}>Kembali ke Ujian</Button></div>;
  }
  if (loading) return <p className="py-10 text-ink/70">Memuat simulasi…</p>;
  if (view?.result) return <MockResultView result={view.result} furigana={state.settings.furigana} onDone={() => router.push("/ujian")} />;

  if (!view) {
    const exam = state.onboarding.exam;
    const contentAvailable = availableExams[exam];
    return (
      <div className="flex max-w-2xl flex-col gap-5">
        <h1 className="font-display text-3xl font-bold">Simulasi mini 12 soal</h1>
        <p className="text-ink/75">Waktu tetap berjalan walaupun halaman ini ditutup atau dimuat ulang.</p>
        <ul className="list-disc pl-5 text-sm text-ink/75"><li>Jawaban tersimpan setiap kali kamu memilih.</li>{exam === "jft" ? <><li>Satu sisa waktu total dipakai untuk semua bagian. Waktu habis langsung mengumpulkan simulasi.</li><li>Kamu boleh kembali dan mengubah jawaban di dalam bagian, kecuali bagian mendengar. Pindah bagian tidak bisa balik dan audio maksimal 2 kali.</li></> : <><li>Waktu habis memindahkan blok atau mengumpulkan otomatis.</li><li>Kamu bebas berpindah soal di dalam blok aktif.</li></>}</ul>
        <p className="rounded-lg border-2 border-line bg-surface p-4 text-sm">Soal contoh untuk latihan, bukan soal resmi.</p>
        {!contentAvailable ? <p role="status" className="font-medium">Masih disiapkan</p> : <Button size="lg" disabled={busy} onClick={() => void start()}>{busy ? "Menyiapkan simulasi…" : "Mulai simulasi"}</Button>}
        <Button variant="ghost" className="self-start" onClick={() => router.push("/ujian")}>Kembali ke Ujian</Button>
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
  const lastSection = view.activeSectionIndex === view.sections.length - 1;
  const isLinearListening = !section.canGoBackward && !section.canSkip;

  return (
    <div className="flex min-w-0 flex-col gap-5 pb-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h1 className="mt-1 font-display text-2xl font-bold">{section.label}</h1></div>
        <div className="rounded-lg border-2 border-line bg-surface px-4 py-2 text-right"><p className="flex items-center gap-2 text-xs text-ink/65"><Clock3 aria-hidden size={16} /> {view.exam === "jft" ? "Sisa waktu total" : "Sisa waktu blok"}</p><p aria-label={view.exam === "jft" ? "Sisa waktu total" : "Sisa waktu blok"} role="timer" className="font-display text-2xl font-bold tabular-nums">{formatClock((deadline ?? now) - now)}</p></div>
      </div>
      {error ? <p role="alert" className="rounded-lg border-2 border-wrong bg-surface p-3 text-sm text-wrong">{error}</p> : null}
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-ink/70"><span>{view.exam === "jft" ? "Bagian" : "Blok"} {view.activeSectionIndex + 1} dari {view.sections.length}</span><span>Soal {position + 1} dari {section.questionCount}</span><span aria-live="polite">{busy ? "Menyimpan jawaban…" : "Jawaban tersimpan"}</span></div>
      <nav aria-label={view.exam === "jft" ? "Soal dalam bagian" : "Soal dalam blok"} className="flex flex-wrap gap-2">{sectionIndexes.map((index) => {
        const item = view.questions.find((entry) => entry.questionIndex === index);
        const nextLinear = isLinearListening && index === view.currentQuestionIndex + 1;
        const forbidden = isLinearListening
          ? index !== view.currentQuestionIndex && !nextLinear
          : !item;
        const markedItem = item ? view.markedQuestionIds.includes(item.id) : false;
        const answeredItem = item ? view.answers[item.id] !== undefined : false;
        return <button key={item?.id ?? `belum-dibuka-${index}`} type="button" aria-label={`Soal ${sectionIndexes.indexOf(index) + 1}${markedItem ? ", ditandai" : ""}`} aria-current={index === view.currentQuestionIndex ? "true" : undefined} disabled={busy || forbidden || (!item && !nextLinear)} onClick={() => void act({ type: "navigate", questionIndex: index })} className="relative min-h-11 min-w-11 rounded-lg border-2 border-line bg-surface px-3 font-medium disabled:cursor-not-allowed disabled:opacity-40 aria-current:border-action aria-current:bg-action aria-current:text-action-contrast">{sectionIndexes.indexOf(index) + 1}{answeredItem ? <span className="absolute bottom-1 left-1/2 h-1 w-1 -translate-x-1/2 rounded-full bg-current" aria-hidden /> : null}{markedItem ? <Bookmark aria-hidden className="absolute -right-1 -top-1 bg-surface" size={14} /> : null}</button>;
      })}</nav>
      <div className={stimulus ? "grid min-w-0 gap-5 xl:grid-cols-2 xl:items-start xl:gap-8" : "flex min-w-0 flex-col gap-5 lg:max-w-3xl"}>
      {stimulus ? <section className="min-w-0 xl:sticky xl:top-6 xl:max-h-[calc(100dvh-3rem)] xl:overflow-y-auto rounded-lg border-2 border-line bg-surface p-4"><h2 className="font-display text-lg font-bold" lang="ja"><Furigana text={stimulus.title ?? ""} enabled={state.settings.furigana} /></h2><div className="mt-3"><StimulusText text={stimulus.text} enabled={state.settings.furigana} /></div></section> : null}
      <div className="flex min-w-0 flex-col gap-5">
      <MockAudio question={question} plays={view.audioPlays[question.id] ?? 0} maxPlays={section.maxAudioPlays} disabled={busy} onPlay={() => act({ type: "playAudio", questionId: question.id })} />
      <section aria-labelledby="pertanyaan-simulasi">
        <p className="text-sm text-ink/65">{QUESTION_TYPE_META[question.type].label}</p>
        <QuestionPrompt as="h2" headingId="pertanyaan-simulasi" headingClassName="mt-2" prompt={question.prompt} instruction={getQuestionInstruction(question.type, view.exam === "jft" ? "id" : "ja")} instructionLanguage={view.exam === "jft" ? "id" : "ja"} furigana={state.settings.furigana} />
        {question.starPosition ? <p className="mt-2 text-sm text-ink/70">Bintang ★ ada di posisi {question.starPosition}.</p> : null}
      </section>
      <div data-answer-choices className="flex flex-col gap-3" role="group" aria-label="Pilihan jawaban simulasi">{question.choices.map((choice, index) => <AnswerChoice key={index} marker={String(index + 1)} selected={selected === index} disabled={busy} onSelect={() => void act({ type: "answer", questionId: question.id, choiceIndex: index })}>{choice.imageSrc ? <Image src={choice.imageSrc} alt={stripFurigana(choice.imageAlt ?? "")} width={140} height={105} unoptimized /> : <Furigana text={choice.text ?? ""} enabled={state.settings.furigana} />}</AnswerChoice>)}</div>
      {section.canMark ? <Button variant="ghost" className="self-start px-2" disabled={busy} aria-pressed={marked} onClick={() => void act({ type: "mark", questionId: question.id, marked: !marked })}>{marked ? <BookmarkCheck aria-hidden size={19} /> : <Bookmark aria-hidden size={19} />}{marked ? "Ditandai untuk dilihat lagi" : "Tandai untuk dilihat lagi"}</Button> : null}
      <div className="mt-2 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
        <Button variant="secondary" disabled={busy || position <= 0 || !section.canGoBackward} onClick={() => void act({ type: "navigate", questionIndex: sectionIndexes[position - 1] ?? view.currentQuestionIndex })}><ArrowLeft aria-hidden size={18} /> Sebelumnya</Button>
        {position < sectionIndexes.length - 1 ? <Button data-enter-action disabled={busy} onClick={() => void act({ type: "navigate", questionIndex: sectionIndexes[position + 1] ?? view.currentQuestionIndex })}>Berikutnya <ArrowRight aria-hidden size={18} /></Button> : <Button disabled={busy} onClick={() => lastSection ? setConfirmSubmit(true) : void act({ type: "finishSection" })}>{lastSection ? "Kumpulkan simulasi" : view.exam === "jft" ? "Selesaikan bagian" : "Selesaikan blok"}<Flag aria-hidden size={18} /></Button>}
      </div>
      {lastSection ? <Button variant="ghost" className="self-end" disabled={busy} onClick={() => setConfirmSubmit(true)}>Kumpulkan sekarang</Button> : null}
      </div>
      </div>
      {leaveHref ? <div className="fixed inset-0 z-50 flex items-end justify-center bg-overlay p-4 sm:items-center"><section role="alertdialog" aria-modal="true" onKeyDown={(event) => { if (event.key === "Escape") setLeaveHref(null); }} aria-labelledby="konfirmasi-keluar" className="w-full max-w-md rounded-lg border-2 border-line bg-surface p-5"><h2 id="konfirmasi-keluar" className="font-display text-xl font-bold">Keluar dari simulasi?</h2><p className="mt-3 text-ink/75">Jawabanmu sudah tersimpan, tapi waktu tetap berjalan. Untuk lanjut lagi, buka tab Ujian lalu pilih Mulai simulasi mini.</p><div className="mt-5 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end"><Button variant="secondary" onClick={() => router.push(leaveHref)}>Ya, keluar</Button><Button autoFocus onClick={() => setLeaveHref(null)}>Lanjut mengerjakan</Button></div></section></div> : null}
      {confirmSubmit ? <div className="fixed inset-0 z-50 flex items-end justify-center bg-overlay p-4 sm:items-center"><section role="alertdialog" aria-modal="true" aria-labelledby="konfirmasi-kumpul" className="w-full max-w-md rounded-lg border-2 border-line bg-surface p-5"><h2 id="konfirmasi-kumpul" className="font-display text-xl font-bold">Kumpulkan simulasi?</h2><p className="mt-3 text-ink/75">Masih ada <strong>{emptyCount} soal kosong</strong>. Jawaban tidak bisa diubah setelah dikumpulkan.</p><div className="mt-5 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end"><Button variant="secondary" disabled={busy} onClick={() => setConfirmSubmit(false)}>Batal</Button><Button disabled={busy} onClick={() => void act({ type: "submit", confirm: true }).then((success) => { if (success) setConfirmSubmit(false); })}>Ya, kumpulkan</Button></div></section></div> : null}
    </div>
  );
}
