"use client";

import { Volume2, VolumeX } from "lucide-react";

export function SoundToggle({
  enabled,
  onToggle,
}: {
  enabled: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      aria-label="Suara efek"
      aria-pressed={enabled}
      title={enabled ? "Matikan suara efek" : "Nyalakan suara efek"}
      onClick={onToggle}
      className="press-light inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-lg border-2 border-line bg-surface text-ink hover:bg-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action"
    >
      {enabled ? <Volume2 aria-hidden size={20} /> : <VolumeX aria-hidden size={20} />}
    </button>
  );
}
