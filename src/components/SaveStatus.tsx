"use client";

import { useGuest } from "@/components/GuestProvider";

export function SaveStatus() {
  const { saving, storageError } = useGuest();
  return (
    <p role="status" aria-live="polite" className="text-xs text-ink/60">
      {storageError ? "Penyimpanan gagal" : saving ? "Menyimpan progres…" : "Progres tersimpan"}
    </p>
  );
}
