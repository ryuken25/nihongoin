"use client";

import { useGuest } from "@/components/GuestProvider";

export function SaveStatus({ showSaved = false }: { showSaved?: boolean }) {
  const { state, saving, storageError } = useGuest();
  const hasProgress =
    state.onboarding.step !== "welcome" ||
    state.activeSession !== null ||
    state.completedSessions.length > 0 ||
    Object.values(state.activity).some((day) => day.answered > 0);

  if (!storageError && (!showSaved || (!saving && !hasProgress))) {
    return null;
  }

  return (
    <p role="status" aria-live="polite" className="text-xs text-ink/60">
      {storageError ? "Penyimpanan gagal" : saving ? "Menyimpan progres…" : "Progres tersimpan"}
    </p>
  );
}
