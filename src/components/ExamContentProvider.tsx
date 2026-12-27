"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";

import { useGuest } from "@/components/GuestProvider";
import { EXAM_INFO, type ExamId } from "@/config/exams";
import type { ExamContentPackage } from "@/lib/exam-content";

interface ExamContentEntry {
  status: "loading" | "ready" | "error";
  content: ExamContentPackage | null;
  error: string | null;
}

interface ExamContentContextValue {
  entries: Partial<Record<ExamId, ExamContentEntry>>;
  ensure: (exam: ExamId, retry?: boolean) => Promise<void>;
}

export interface ExamContentValue {
  exam: ExamId;
  content: ExamContentPackage | null;
  loading: boolean;
  error: string | null;
  retry: () => void;
}

const ExamContentContext = createContext<ExamContentContextValue | null>(null);

function isExamContentPackage(value: unknown, exam: ExamId): value is ExamContentPackage {
  if (typeof value !== "object" || value === null) return false;
  const candidate = value as Partial<ExamContentPackage>;
  const activities = candidate.activities;
  const activitiesValid = activities === null || (
    typeof activities === "object"
    && activities !== null
    && activities.exam === exam
    && Array.isArray(activities.words)
    && Array.isArray(activities.listenOrder)
  );
  return candidate.exam === exam
    && Array.isArray(candidate.questions)
    && Array.isArray(candidate.stimuli)
    && Array.isArray(candidate.lessons)
    && Array.isArray(candidate.stories)
    && activitiesValid
    && candidate.questions.every((question) => question.exam === exam)
    && candidate.stimuli.every((stimulus) => stimulus.exam === exam)
    && candidate.lessons.every((lesson) => lesson.exam === exam)
    && candidate.stories.every((story) => story.lessonId.startsWith(`${exam}/`));
}

export function ExamContentProvider({ children }: { children: ReactNode }) {
  const [entries, setEntries] = useState<Partial<Record<ExamId, ExamContentEntry>>>({});
  const entriesRef = useRef(entries);
  const pending = useRef(new Map<ExamId, Promise<void>>());

  const updateEntry = useCallback((exam: ExamId, entry: ExamContentEntry) => {
    entriesRef.current = { ...entriesRef.current, [exam]: entry };
    setEntries(entriesRef.current);
  }, []);

  const ensure = useCallback(async (exam: ExamId, retry = false) => {
    const current = entriesRef.current[exam];
    if (current?.status === "ready" || current?.status === "loading") {
      return pending.current.get(exam) ?? Promise.resolve();
    }
    if (current?.status === "error" && !retry) return;

    updateEntry(exam, { status: "loading", content: null, error: null });
    const request = fetch(`/konten/${exam}`)
      .then(async (response) => {
        if (!response.ok) throw new Error("Paket soal belum bisa dimuat.");
        const body: unknown = await response.json();
        if (!isExamContentPackage(body, exam)) {
          throw new Error("Paket soal tidak cocok dengan ujian pilihanmu.");
        }
        // Paket lama di cache HP belum membawa daftar suara.
        updateEntry(exam, { status: "ready", content: { ...body, voices: body.voices ?? {} }, error: null });
      })
      .catch(() => {
        updateEntry(exam, {
          status: "error",
          content: null,
          error: "Soal belum bisa dimuat. Cek internetmu, lalu coba lagi.",
        });
      })
      .finally(() => {
        pending.current.delete(exam);
      });
    pending.current.set(exam, request);
    return request;
  }, [updateEntry]);

  return (
    <ExamContentContext.Provider value={{ entries, ensure }}>
      {children}
    </ExamContentContext.Provider>
  );
}

export function useExamContent(exam?: ExamId, enabled = true): ExamContentValue {
  const context = useContext(ExamContentContext);
  const { state, loading: guestLoading } = useGuest();
  if (!context) throw new Error("useExamContent harus dipakai di dalam ExamContentProvider");
  const { entries, ensure } = context;
  const selectedExam = exam ?? state.onboarding.exam;
  const entry = entries[selectedExam];
  const shouldLoad = enabled && !guestLoading;

  useEffect(() => {
    if (shouldLoad) void ensure(selectedExam);
  }, [ensure, selectedExam, shouldLoad]);

  const retry = useCallback(() => {
    void ensure(selectedExam, true);
  }, [ensure, selectedExam]);

  return {
    exam: selectedExam,
    content: entry?.content ?? null,
    loading: enabled && (guestLoading || !entry || entry.status === "loading"),
    error: entry?.error ?? null,
    retry,
  };
}

export function examContentLoadingLabel(exam: ExamId): string {
  return `Memuat soal ${EXAM_INFO[exam].name}…`;
}
