"use client";

import { SpeakerMark } from "@/components/VoiceBars";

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
      className={`-mr-2 inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-md hover:bg-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-action ${enabled ? "text-action" : "text-ink/65"}`}
    >
      <SpeakerMark off={!enabled} className="h-7 w-7" />
    </button>
  );
}
